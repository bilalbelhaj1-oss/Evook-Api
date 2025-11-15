const User = require('../models/User');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const mongoose = require('mongoose')
const crypto = require('crypto');
const { sendEmail } = require('../utils/sendEmail');
const AppError = require('../utils/AppError');
const { uploadBufferToCloudinary } = require('../utils/uploadToCloudinary');
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');
const cloudinary = require('../config/cloudinary');
const { createToken, createEmailHtml } = require('../utils/helper');
const Payment = require('../models/Payment');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.registerUser = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password } = req.body;

    // Check if email already exists
    const emailExists = await User.findOne({ email });
    if (emailExists) return next(new AppError('Email already exists', 400));

    // Initialize new user
    const newUser = new User({ firstName, lastName, email, password });

    // Handle avatar upload
    if (req.file) {
      const uploadedAvatar = await uploadBufferToCloudinary(req.file, {
        resource_type: 'image',
        folder: 'avatars'
      });
      newUser.avatar = {
        url: uploadedAvatar.secure_url,
        publicId: uploadedAvatar.public_id
      };
    }

    // Create verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    newUser.verificationToken = crypto.createHash('sha256').update(verificationToken).digest('hex');
    newUser.verificationTokenExpires = Date.now() + 60 * 60 * 1000; // 1 hour

    await newUser.save();

    // Generate verification URL and email
    const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}&id=${newUser._id}`;
    const html = createEmailHtml(
      'Verify Your Email for Evook Account',
      'Click the link below to confirm your email. This link expires in 1 hour.',
      link=verifyUrl
    );

    await sendEmail(newUser.email, 'Verify your Evook Account', `Open: ${verifyUrl} to verify your account`, html);

    res.status(201).json({ message: 'Account created. Check your email to verify your account.' });
  } catch (err) {
    console.error(err);
    next(err);
  }
};

exports.verifyEmail = async (req, res, next) => {
  const { userId, token } = req.params;

  if (!userId || !token) return next(new AppError('Invalid request', 400));

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    console.log(hashedToken);
    const user = await User.findOne({
      _id: userId,
      verificationToken: hashedToken,
      verificationTokenExpires: { $gt: Date.now() }
    });

    console.log(user);

    if (!user) return next(new AppError('Invalid or expired verification token', 400));

    // Mark as verified
    user.isVerified = true;
    user.verificationToken = null;
    user.verificationTokenExpires = null;
    await user.save();

    // Notify user
    await Notification.create({
      type: 'success',
      title: 'Account verified',
      message: 'Your account has been successfully created',
      userId
    });

    // Send verification success email
    const html = createEmailHtml(
      'Account Verified',
      `Hey ${user.firstName} ${user.lastName}, your Evook account has been successfully verified.`
    );

    await sendEmail(user.email, 'Account Verified', 'Your account has been verified successfully', html);

    res.status(200).json({ message: 'Account verified successfully' });
  } catch (err) {
    console.error(err);
    next(err);
  }
};

exports.loginUser = async (req, res, next) => {
  const { email, password } = req.body;

  try {
    // Check email & verification
    const user = await User.findOne({ email, isVerified: true });
    if (!user) return next(new AppError('Invalid email or password', 401));

    // Compare password
    const passwordMatch = await user.comparePassword(password);
    if (!passwordMatch) return next(new AppError('Invalid email or password', 401));

    // Prepare JWT payload
    const payload = {
      userId: user._id,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar:user.avatar
    };

    const accessToken = createToken(payload, process.env.ACCESS_TOKEN_SECRET, '15m');
    const refreshToken = createToken(payload, process.env.REFRESH_TOKEN_SECRET, '15d');

    const isProd = process.env.NODE_ENV === 'production';

    // Set cookies
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'Lax',
      maxAge: 15 * 60 * 1000
    });
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'Lax',
      maxAge: 15 * 24 * 60 * 60 * 1000
    });

    res.status(200).json({
      message: 'Login successful',
      user: {
        userId: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        createdAt:user.createdAt,
        email: user.email
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.userInfo = async (req, res, next) => {
    const userId = req.user.userId;
    try{
        const user = await User.findById({_id:userId},{firstName:1, lastName:1, avatar:1, email:1, role:1, createdAt:1});
        console.log(user)
        if(!user) return next(new AppError('User Not found', 404));
        res.status(200).json(user);
    }catch(err){
        next(err);
    }
}

exports.updateUserInfo = async (req, res, next) => {
    const userId = req.user.userId;
    const allowedUpdates = ['firstName', 'lastName', 'email'];
    const updates = Object.keys(req.body);
    const isValidOperation = updates.every(update=>allowedUpdates.includes(update));
    if(!isValidOperation) return next(new AppError('Invalid update field', 400));
    let emailUpdate = false;
    try{
        const user = await User.findById(userId,{firstName:1, lastName:1, avatar:1, email:1, role:1});
        if(updates.includes('email') && req.body.email !== user.email){
            user.isVerified = false;
            const verificationToken = crypto.randomBytes(32).toString('hex');
            user.verificationToken = crypto.createHash('sha256').update(verificationToken).digest('hex');
            user.verificationTokenExpires = Date.now() + 60 * 60 * 1000;

            const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}&id=${user._id}`;
            const html = createEmailHtml(
                'Verify Your New Email',
                'Click the link below to confirm your new email. This link expires in 1 hour.',
                verifyUrl
            );
            await sendEmail(user.email, 'Verify your new Evook email', `Open: ${verifyUrl} to verify your account`, html);
            emailUpdate = true;
        }
        const message = updates.includes('email') && req.body.email !== user.email
        ? 'Profile updated. Please verify your new email.'
        : 'Profile updated successfully';
        for (const update of updates) {
            user[update] = req.body[update];
        }
        let prevAvatar;
        if(req.file){
            prevAvatar = user.avatar;
            console.log(req.file);
            const updatedAvatar = await uploadBufferToCloudinary(req.file,{folder:'avatars', resource_type:'image'});
            if(!updatedAvatar?.secure_url) return next(new AppError('Failed to update profile picture', 400));
            console.log(updatedAvatar);
            user.avatar = {
                url:updatedAvatar.secure_url,
                publicId:updatedAvatar.public_id
            }
        }
        await user.save();
        res.status(200).json({user,message, emailUpdate});
        if(prevAvatar?.publicId){
            cloudinary.uploader.destroy(prevAvatar.publicId)
            .catch(err => console.error('Failed to delete previous avatar:', err));
        }
    }catch(err){
        next(err);
    }
}

exports.changePassword = async (req, res, next) => {
    const userId = req.user.userId;
    const { currentPassword, newPassword } = req.body;

    try {
        const user = await User.findById(userId);
        if(!user) return next(new AppError('User not found', 404));

        const passwordMatch = await user.comparePassword(currentPassword);
        if(!passwordMatch) return next(new AppError('Current password is not valid', 400));

        user.password = newPassword;
        await user.save();

        await Notification.create({
            userId,
            title: 'Password Change',
            type: 'success',
            message: `Hey ${user.firstName}, your password has been updated successfully.`
        });

        res.status(200).json({ message: "Password changed successfully" });
    } catch (err) {
        next(err);
    }
};

exports.forgotPassword = async (req, res, next) => {
    const {email} = req.body;
    if(!email) return next(new AppError('Email is required to reset your password'));

    try{
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // generate code
        const verificationCode = Math.floor(100000 + Math.random() * 900000);
        const codeExpires = Date.now() + 15 * 60 * 1000;

        user.passwordResetCode = verificationCode;
        user.passwordResetExpires = codeExpires;
        await user.save();

        // generate html message
        const html = createEmailHtml("password Reset Code", `your verification code <strong>${verificationCode}</strong> It will expire in 15 minutes.`);

        // send the code via email
        await sendEmail(user.email, 'Password Reset',`Your password reset code is: ${verificationCode}. It will expire in 15 minutes.`,html);

        res.status(200).json({ message: 'If the email exists, a reset code has been sent.', email });
    }catch(err){
        next(err);
    }
}

exports.verifyCode = async (req, res, next) => {
    const { email, code } = req.body;
    if (!email || !code) return next(new AppError("Email and code are required", 400));

    try {
        const user = await User.findOne({ email });
        if (!user) return next(new AppError('User not found', 404));

        if (user.passwordResetCode !== Number(code) || user.passwordResetExpires < Date.now()) {
            return next(new AppError("Invalid or expired code", 400));
        }

        user.passwordResetCode = null;
        user.passwordResetExpires = null;
        await user.save();

        res.status(200).json({ message: "Code verified. You can now reset your password.", email });
    } catch (err) {
        next(err);
    }
}

exports.ressetPassword = async (req, res, next) => {
    const { email, newPassword } = req.body;

    try{
        const user = await User.findOne({email});
        if(!user) return next(new AppError('User Not Found', 404));
        user.password = newPassword;
        await user.save();
        res.status(200).json({ message: "Password reset successfully" });
    }catch(err){
        next(err);
    }
}

exports.deleteUser = async (req, res, next) => {
    const { email } = req.body;
    const userId = req.user.userId;

    if (!email) return next(new AppError('Please provide email to delete this account', 400));

    try {
        const user = await User.findOne({ _id: userId, email });
        if (!user) return next(new AppError('User not found', 404));
        user.isDeleted = true;
        await user.save();
        res.status(200).json({ message: "Account deleted successfully" });
    } catch (err) {
        next(err);
    }
};

exports.logoutUser = async (req, res, next) => {
    // Clear access token
    res.clearCookie("accessToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    });

    // Clear refresh token
    res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    });
    return res.status(200).json({ message: "Logged out successfully" });
}

exports.getNewAccessToken = async (req, res, next) => {
  const refreshToken = req.cookie.refreshToken;
  if(!refreshToken) return next(new AppError('not authenticated', 403));
  try{
    // generate new access Token
    const data = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    const accessToken = createToken(data,process.env.ACCESS_TOKEN_SECRET);
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'Lax',
      maxAge: 15 * 60 * 1000
    })
    res.status(200).json({accessToken})
  }catch(err){
    next(err);
  }
}

exports.getAllUsers = async (req, res, next) => {
  try{
    const users = await  User.find().select("-password -__v");;
    res.status(200).json({
      success:true,
      count:users.length,
      users
    });
  }catch(err){
    next(err);
  }
}

exports.getUserInterestedEvents = async (req, res, next) => {
  const userId = req.user.userId;
  try{
    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError("User not found", 404));
    }
    const events = await Event.find({_id:{$in:user.interestedEvents}});
    res.status(200).json({
      success:true,
      count:events.length,
      events
    });
  }catch(err){
    next(err);
  }
}

exports.getUserEvents = async (req, res, next) => {
  const userId = req.user.userId;
  const { search, status, from, to } = req.query;
  try{
    const query ={userId};
    if(status) query.status = status;
    if(from && to) {
      query.createdAt = { $gte: new Date(from), $lte: new Date(to)};
    }
    let orConditions = [];
    if (search) {
      const regex = new RegExp(search, 'i');
      orConditions.push(
        { title: regex },
        { description: regex },
        { keywords: regex },
        { city: regex },
        { country: regex },
        { category: regex }
      );
    }
    if (orConditions.length > 0) {
      query.$or = orConditions;
    }
    const events = await Event.find(query);
    res.status(200).json({
      success:true,
      count:events.length,
      events
    });
  }catch(err){
    next(err);
  }
}

exports.getUserBookings = async (req, res, next) => {
  const userId = req.user.userId;
  try{
    /* const t =  await Ticket.aggregate([
      {
        $match: {
          userId: userId
        }
      },
      {
        $lookup: {
          from:'events',
          localField:'eventId',
          foreignField:'_id',
          as:'event'
        }
      },
      $addFields:{

      }
    ]) */
    const tickets = await Ticket.find({ userId }).populate("eventId").sort({createdAt: -1});
    res.status(200).json({
      success:true,
      count:tickets.length,
      tickets
    })
  }catch(err){
    next(err)
  }
}

exports.googleAuthenticate = async (req, res, next) => {
  try {
    console.log(req.user);

    const { isLogin, ...payload } = req.user; 

    const accessToken = createToken(payload, process.env.ACCESS_TOKEN_SECRET, '15m');
    const refreshToken = createToken(payload, process.env.REFRESH_TOKEN_SECRET, '15d');

    const isProd = process.env.NODE_ENV === 'production';

    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'None' : 'Lax',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'None' : 'Lax',
      maxAge: 15 * 24 * 60 * 60 * 1000,
    });

    if (!req.user.isLogin) {
      // create notification
      await Notification.create({
        userId: req.user.userId,
        title: 'Account Created',
        type: 'success',
        message: `Hey, ${req.user.firstName}, your account was created successfully. Welcome to Evook!`,
      });
    }
    console.log(req.user.role);
    if(req.user.role === 'organizer') {
      res.redirect(`${process.env.CLIENT_URL}/organizer/dashboard`);
    } else {
      res.redirect(`${process.env.CLIENT_URL}/events`);
    }
  } catch (err) {
    next(err);
  }
};

exports.connectStripeAccount = async (req, res, next) => {
  const userId = req.user.userId;
  try{
    const account = await stripe.accounts.create({
      type: 'express',
      country: "US",
      capabilities: {
        transfers: { requested: true },
      },
    })
    const user = await User.findById(userId);
    user.stripeAccountId = account.id;
    await user.save();
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.CLIENT_URL}/stripe/onboarding/refresh`,
      return_url: `${process.env.CLIENT_URL}/stripe/onboarding/complete`,
      type: 'account_onboarding',
    })
    res.json({ url: accountLink.url });
  }catch(err){
    next(err);
  }
}

exports.requestToOrganizeEvent = async (req, res) => {
  const accessToken = req.cookies?.accessToken;
  if (!accessToken) {
    return res.status(200).json({
      error: 'You need to Create an Account before creating events.',
      action: 'create_account'
    })
  }
  try {
    const decoded = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
    const user = await User.findById(decoded.userId);
    if (!user.stripeCompleted) {
      return res.status(200).json({
        error: 'You need to connect your Stripe account before creating events.',
        action: 'connect_stripe'
      });
    }
    return res.status(200).json({
      url:`/addevent`
    })
  } catch (err) {
    console.log(err);
    return res.redirect(`${process.env.CLIENT_URL}/register`);
  }
};

exports.connectStripeComplete = async (req, res, next) => {
  const userId = req.user.userId;
  try{
    const user = await User.findById(userId)
    if(!user) return next(new AppError('User Not Found', 404));
    user.stripeCompleted = true;
    user.role = 'organizer';
    user.stripeAccountId = 'acct_1SQof8PRA2HMaqBg';
    await user.save();
    res.status(200).json({message:'Account connected'});
  }catch(err){
    next(new AppError('Internal Server Error', 500))
  }
}

exports.getDashboardStats = async (req, res, next) => {
  const userId = new  mongoose.Types.ObjectId(req.user.userId);
  console.log(userId)
  const { days = 7 } = req.query;
  try{
    const earnings = await Payment.aggregate([
      {
        $match: {
          recipientId: userId,
          operation: 'book'
        }
      },
      {
        $group: {
          _id: null,
          totalEarnings: { $sum: "$recievedAmount" }
        }
      }
    ])
    const stats =  await Event.aggregate([
      {$match:{userId}},
      {
        $lookup:{
          from:'tickets',
          localField:'_id',
          foreignField:'eventId',
          as:'tickets'
        }
      },
      {
        $addFields:{
          tickets:{
            $filter: {
              input: '$tickets',
              as: "t",
              cond: { $in: ["$$t.status", ["active","used","gifted","expired"]] }
            }
          }
        }
      },
      {
        $group:{
          _id:null,
          totalEvents: {$sum: 1},
          activeEvents: {$sum: {$cond:[{$eq:['$status', 'published']},1,0]}},
          totalSoldTickets: { $sum: {$size: "$tickets"} }
        }
      }
    ])
    const totalEarnings = earnings.length >0 ?earnings[0].totalEarnings:0;
    const totalEvents = stats.length > 0 ? stats[0].totalEvents: 0;
    const activeEvents = stats.length > 0 ? stats[0].activeEvents : 0;
    const totalSoldTickets = stats.length > 0 ? stats[0].totalSoldTickets : 0
    const dateRange = new Date();
    dateRange.setDate(dateRange.getDate() - Number(days));
    const ticketsByDate = await Payment.aggregate([
      {
        $match : { recipientId: userId, createdAt: { $gte: dateRange }, status:'success', operation:'book' }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: '$createdAt' } },
          ticketsSold: {$sum: 1}
        }
      },
      { $sort: { "_id": 1 } }
    ])
    const chartData = ticketsByDate.map(d => ({ date: d._id, ticketsSold: d.ticketsSold }));
    res.status(200).json({
      totalEarnings,
      totalEvents,
      activeEvents,
      totalSoldTickets,
      chartData
    })
  }catch(err){
    next(err);
  }
}