const Event = require('../models/Event');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Payment = require('../models/Payment');
const AppError = require('../utils/AppError');
const { uploadBufferToCloudinary, cloudinaryConfigs, IMAGE_TRANSFORM, VIDEO_UPLOAD_BASE, videoPosterUrl, isVideo, isImage } = require('../utils/uploadToCloudinary');
const { generateAttendessListTemplate } = require('../utils/generateAttendeesListTemplate');
const { generatePdf } = require('../utils/generatePdf')
const cloudinary = require('../config/cloudinary')
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Notification = require('../models/Notification');
async function handleEventCanceling(tickets, title) {
  try {
    let refund;
    for (const ticket of tickets) {
      const refund = await stripe.refunds.createRefund({ payment_intent: ticket.paymentIntentId  });
      console.log(refund);
      // log payment refund
      await Payment.create({
        recipientId: ticket.userId,
        recievedAmount: ticket.price,
        amount: ticket.price,
        platformFees: 0,
        eventId: ticket.eventId,
        operation: 'refunded',
        status: 'success',
        ticketId: ticket._id
      })

      // notify users
      await Notification.create({
        userId: ticket.userId,
        type: 'info',
        title: 'Ticket canceld',
        message: `your ticket for ${event.title} was canceled by evook admins please contact the support if you did not recieve your money back`
      })

      ticket.status ='canceled';
      await ticket.save();
    }
  } catch(err) {
    console.log(err);
  }
}

// create event
exports.createEvent = async (req, res, next) => {
    const userId = req.user.userId;
    try {
        const event = new Event({
            ...req.body,
            userId
       })
       event.draftStep = 2;
       const newEvent = await event.save()
       res.status(201).json(newEvent);
    }catch(err){
        next(err);
    }
}
// add event time dates and location
exports.eventDateTimeLocation = async (req, res, next) => {
    const eventId = req.params.eventId;
    const userId = req.user.userId;
    if(!eventId){
        throw new AppError('No EventId', 400);
    }
    try{
        const event = await Event.findOne({_id: eventId, userId});
        if(!event){
            throw new AppError('Event Not Found', 404);
        }
        Object.assign(event, {
            date: req.body.date,
            startTime: req.body.startTime,
            endTime: req.body.endTime,
            timeZone: req.body.timeZone,
            venueName: req.body.venueName,
            country: req.body.country,
            city: req.body.city,
            address: req.body.address,
            coordinates: {
                lat: req.body.lat,
                lng: req.body.lng
            },
        })
        event.draftStep = 3;
        const updatedEvent = await event.save();
        res.status(200).json(updatedEvent);
    }catch(err){
        next(err);
    }

}
// add event tickets
exports.eventTickets = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  try {
    const event = await Event.findOne({_id: eventId, userId});
    if (!event) {
      throw new AppError('Event Not Found', 404);
    }
    event.tickets = req.tickets; 
    event.draftStep = 4;
    const updatedEvent = await event.save();
    res.status(200).json(updatedEvent);
  } catch (err) {
    next(err);
  }
};
// event media
exports.eventMedia = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  try {
    const event = await Event.findOne({_id: eventId, userId});
    if (!event) throw new AppError('Event Not Found', 404);

    // Validate presence/counts
    const bannerFiles = req.files.banner || [];
    const galleryFiles = req.files.gallery || [];
    const { MAX_GALLERY_FILES, MAX_VIDEOS_IN_GALLERY, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } = cloudinaryConfigs;
    if (bannerFiles.length === 0) {
      throw new AppError('Banner is required', 400);
    }
    if (galleryFiles.length > MAX_GALLERY_FILES) {
      throw new AppError(`Max ${MAX_GALLERY_FILES} gallery files allowed`, 400);
    }

    //Per-file size/type checks 
    for (const f of bannerFiles) {
      if (!isImage(f.mimetype)) throw new AppError('Banner must be an image', 400);
      if (f.size > MAX_IMAGE_BYTES) throw new AppError(`Banner image too large (max ${MAX_IMAGE_BYTES}MB)`, 400);
    }
    let videoCount = 0;
    for (const f of galleryFiles) {
      if (isImage(f.mimetype)) {
        if (f.size > MAX_IMAGE_BYTES) throw new AppError(`One of your images is too large (max ${MAX_IMAGE_BYTES}MB)`, 400)
      } else if (isVideo(f.mimetype)) {
        videoCount += 1;
        if (f.size > MAX_VIDEO_BYTES) throw new AppError(`One of your videos is too large (max ${MAX_VIDEO_BYTES}MB)`, 400);
      } else {
        throw new AppError('Invalid gallery file type', 400);
      }
    }
    if (videoCount > MAX_VIDEOS_IN_GALLERY) {
      throw new AppError(`Max ${MAX_VIDEOS_IN_GALLERY} videos allowed in gallery`, 400);
    }

    //Upload banner with transforms
    const bannerFile = bannerFiles[0];
    const bannerOptions = {
      ...IMAGE_TRANSFORM,
      folder: `events/${eventId}/banner`
    };
    const bannerUpload = await uploadBufferToCloudinary(bannerFile, bannerOptions);
    event.banner.url = bannerUpload.secure_url;
    event.banner.public_id = bannerUpload.public_id;

    //Upload gallery (parallel, but validate duration & cleanup if needed)
    const uploads = galleryFiles.map(async (file) => {
      if (isImage(file.mimetype)) {
        const imgOptions = {
          ...IMAGE_TRANSFORM,
          folder: `events/${eventId}/gallery`
        };
        const resImg = await uploadBufferToCloudinary(file, imgOptions);
        return { type: 'image', url: resImg.secure_url, public_id:resImg.public_id };
      } else { // video
        const vidOptions = {
          ...VIDEO_UPLOAD_BASE,
          folder: `events/${eventId}/gallery`
        };
        const resVid = await uploadBufferToCloudinary(file, vidOptions);

        // duration check post-upload 
        if (resVid?.duration && resVid.duration > MAX_VIDEO_SECONDS) {
          // cleanup the too-long video
          try {
            await cloudinary.uploader.destroy(resVid.public_id, { resource_type: 'video'});
          } catch (e) {
            // log and continue; not fatal for client response
            console.error('Failed to cleanup long video:', e);
          }
          throw new AppError(`Video exceeds ${MAX_VIDEO_SECONDS}s`, 400);
        }

        const poster = videoPosterUrl(resVid.public_id);
        return { type: 'video', url: resVid.secure_url, public_id:resVid.public_id ,poster };
      }
    });

    let gallery = [];
    try {
      gallery = await Promise.all(uploads);
    } catch (e) {
      console.log(e);
      // If any upload fails (e.g., too long video), return a clean error
       throw new AppError(e.message || 'Invalid media in gallery', 500);
    }
    event.gallery = gallery;
    event.draftStep = 5;
    // set a `videoPreview` if there is at least one video 
    const firstVideo = gallery.find(g => g.type === 'video');
    if (firstVideo?.poster) {
      event.videoPreview = firstVideo.poster;
    }

    await event.save();
    res.status(200).json(event);

  } catch (err) {
    next(err)
  }
};
// publish event
exports.publishEvent =  async (req, res, next) => {
  const eventId = req.params.eventId;
  if(!eventId) throw new AppError('no event Id', 400);
  try{
    const event =  req.event;
    event.status = 'published';
    await event.save();
    res.status(200).json(event);
  }catch(err){
    next(err);
  }

}
// draft event existing one or create new 
exports.draftEvent = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  console.log(eventId);
  try{
    let event;
    if(eventId){
      event = await Event.findOne({_id: eventId, userId});
      if(!event) return next(new AppError('Event Not Found', 400));
      if (event.status === 'published') {
        return next(new AppError('Cannot update a published event as draft', 400));
      }
      Object.keys(req.body).forEach(key => {
        event[key] = req.body[key];
      });
      event.status = 'draft';
    }else{
      event = new Event({...req.body, userId, status:'draft', draftStep: req.body.draftStep || 1});
    }
    await event.save();
    res.status(200).json(event);
  }catch(err){
    next(err);
  }
};
// edit event 
exports.editEvent = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  const allowedUpdates = ['title', 'description', 'categories', 'keywords', 'targetAudience', 'maxCapacity', 'allowedAge'];
  try{
    const event = await Event.findOne({_id: eventId, userId});
    if(!event) return next(new AppError('Event Not Found', 400));
    Object.keys(req.body.event).forEach(key => {
      if (allowedUpdates.includes(key)) {
        event[key] = req.body.event[key];
      }
    });
    await event.save();
    res.status(200).json(event);
  }catch(err){
    next(err);
  }
}

// get all events
exports.getAllEvents = async (req, res, next) => {
  try {
    const { 
      category, 
      keywords, 
      city, 
      country, 
      status, 
      dateFrom, 
      dateTo, 
      minPrice, 
      maxPrice, 
      sortBy = "createdAt", 
      sortOrder = "desc", 
      page = 1, 
      limit = 10
    } = req.query;

    let query = {};

    let orConditions = [];
      if (req.query.search) {
        const regex = new RegExp(req.query.search, 'i');
        orConditions.push(
          { title: regex },
          { description: regex },
          { keywords: regex },
          { city: regex },
          { country: regex },
          { categories: regex }
        );
      }

    if (keywords) {
      const words = keywords.split(',').map(k => new RegExp(k, 'i'));
      orConditions.push(
        { keywords: { $in: words } },
        { title: { $in: words } },
        { description: { $in: words } }
      );
    }

    if (orConditions.length > 0) {
      query.$or = orConditions;
    }

    if (city) query.city = new RegExp(city, 'i');
    if (country) query.country = new RegExp(country, 'i');
    if (category) query.category = new RegExp(category, 'i');
    // Status filter
    if (status) query.status = status;
    console.log(query)
    // Date range
    if (dateFrom || dateTo) {
      query.startDate = {};
      if (dateFrom) query.startDate.$gte = new Date(dateFrom);
      if (dateTo) query.startDate.$lte = new Date(dateTo);
    }

    // Ticket price range
    if (minPrice || maxPrice) {
      query['tickets.price'] = {};
      if (minPrice) query['tickets.price'].$gte = Number(minPrice);
      if (maxPrice) query['tickets.price'].$lte = Number(maxPrice);
    }
    query.date = { $gte: new Date() }
    // Pagination & sorting
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const eventsAgg = await Event.aggregate([
  { $match: query },
  {
    $lookup: {
      from: 'tickets',
      localField: '_id',
      foreignField: 'eventId',
      as: 'relatedTickets'
    }
  },
  {
    $addFields: {
      soldTickets: {
        $size: {
          $filter: {
            input: '$relatedTickets',
            as: 'ticket',
            cond: { $eq: ['$$ticket.status', 'active'] }
          }
        }
      }
    }
  },
  {
    $sort: sort
  },
  {
    $facet: {
      paginatedResults: [
        { $skip: (page - 1) * Number(limit) },
        { $limit: Number(limit) }
      ],
      totalCount: [
        { $count: 'count' }
      ]
    }
  }
    ]);

    const events = eventsAgg[0].paginatedResults;
    const total = eventsAgg[0].totalCount[0]?.count || 0;
    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      count: events.length,
      events
    });

  } catch (err) {
    next(err);
  }
};

// get event details
exports.getEventDetails = async (req, res, next) => {
  const eventId = req.params.eventId;
  try{
    const event = await Event.findById(eventId).lean();
    const totalTickets = await Ticket.countDocuments({eventId});
    event.soldTickets = totalTickets;
    console.log(event);
    if(!event) throw new AppError('Event Not Found', 404);
    res.status(200).json(event);
  }catch(err){
    next(err);
  }
}
// delete event
exports.deleteEvent = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  try{
    const event = await Event.findOneAndDelete({_id: eventId, userId});
    if(!event) throw new AppError('Event Not Found', 404);
    if(event.status === 'published'){
      return next(new AppError('you cannot delete a published event'))
    }
    res.status(204).json({
      message:'event deleted'
    });
  }catch(err){
    next(err);
  }
}
// cancel event
exports.cancelEvent = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  try{
    const event = await Event.findOne({_id: eventId, userId});
    if(!event) throw new AppError('Event Not Found', 404);
    
    // get all the bokked tickets
    const tickets = await Ticket.find({ eventId: event._id, status: 'active' });

    if(!tickets || tickets.length === 0) {
      event.status = 'cancelled';
      res.status(200).json(event);
    } else {
      res.status(200).json(event);
      await handleEventCanceling(tickets, event.title)
    }
  }catch(err){
    next(err);
  }
}

// mark as intersted
exports.markInterested = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  if (!req.user || !req.user.userId) {
  throw new AppError('Unauthorized', 401);
}
  try{
    const event = await Event.findById(eventId);
    if(!event) throw new AppError('Event Not Found', 404);
    if(event.interestedUsers.includes(userId)) throw new AppError('You are already interested in this event', 400);
    await Event.findByIdAndUpdate(eventId, { $addToSet: { interestedUsers: userId } });
    await User.findByIdAndUpdate(userId, {$addToSet: {interestedEvents: eventId}});
    await event.save();
    res.status(200).json(event);
  }catch(err){
    next(err);
  }
}
// remove from interested
exports.unmarkInterested = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  try{
    const event = await Event.findById(eventId);
    if(!event) throw new AppError('Event Not Found', 404);
    if(!event.interestedUsers.includes(userId)) throw new AppError('You are not interested in this event', 400);
    event.interestedUsers.pull(userId);
    await User.findByIdAndUpdate(userId, {$pull: {interestedEvents: eventId}});
    await event.save();
    res.status(200).json(event);
  }catch(err){
    next(err);
  }
}
// list interested users
exports.listInterestedUsers = async (req, res, next) => {
  const eventId = req.params.eventId;
  try{
    const event = await Event.findById(eventId);
    if(!event) throw new AppError('Event Not Found', 404);
    const users = await User.find({_id: {$in: event.interestedUsers}});
    res.status(200).json(users);
  }catch(err){
    next(err);
  }
}

// add ticket
exports.addTicket = async (req, res, next) => {
  try{
    const event = req.event;
    event.tickets.push(req.body);
    await event.save();
    res.status(201).json(req.body);
  }catch(err){
    next(err);
  }
}
// get ticket
exports.getTicket = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  const ticketId = req.params.ticketId;
  if(!ticketId){
    throw new AppError('ticket Id required', 400);
  }
  try{
    const event = await Event.findOne({_id: eventId, userId});
    if(!event){
      throw new AppError('Event Not Found', 404);
    }
    const ticket = event.tickets.find(t=>t.ticketId.toString() === ticketId);
    if(!ticket){
      throw new AppError('Ticket Not Found', 404);
    }
    res.status(200).json(ticket);
  }catch(err){
    next(err);
  }
}
// update ticket
exports.updateTicket =  async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  const ticketId = req.params.ticketId;
  const allowedUpdates = ['price', 'stock'];
  const  updates = Object.keys(req.body);
  const  isValidOperation = updates.every(u=>allowedUpdates.includes(u));
  if(!ticketId){
    throw new AppError('ticket Id required', 400);
  }
  if(!isValidOperation) throw new AppError('invalid  operation', 400);
  try{
    const event = await Event.findOne({_id: eventId, userId});
    if(!event) throw new AppError('Event Not Found', 404);
    const ticket = event.tickets.id(ticketId);
    if(!ticket)throw new AppError('Ticket Not Found', 404);
    updates.forEach(update=>{
      ticket[update] = req.body[update];
    })
    await event.save();
    res.status(200).json(ticket);
  }catch(err){
    next(err);
  }
}

// delete ticket
exports.deleteTicket = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  const ticketId = req.params.ticketId;
  console.log(ticketId);
  if(!ticketId){
    throw new AppError('ticket Id required', 400);
  }
  try{
    const event = await Event.findOne({_id: eventId, userId});
    if(!event) throw new AppError('Event Not Found', 404);
    const ticket = event.tickets.find(t=>t.ticketId.toString() === ticketId);
    console.log(ticket);
    if(!ticket) throw new AppError('Ticket Not Found', 404);
    event.tickets.pull(ticket);
    await event.save();
    res.status(204).send();
  }catch(err){
    next(err);
  }
}



// media updates
// update banner
exports.updateBanner = async (req, res, next) => {
    const userId = req.user.userId;
    const eventId = req.params.eventId;
    try{
        const event = await Event.findOne({_id:eventId, userId});
        if(!event) return next(new AppError('Event Not Found', 404));
        if(!req.file) return next(new AppError('No file uploaded', 400));
        const bannerFile = req.file || null;
        if(!bannerFile) return next(new AppError('No file uploaded', 400));
        console.log(bannerFile);
        const prevBanner = event.banner;
        // check file validity
        if(!isImage(bannerFile.mimetype)) return next(new AppError('Banner must be an image', 400));
        if(bannerFile.size > cloudinaryConfigs.MAX_IMAGE_BYTES) return next(new AppError(`Banner image too large (max ${cloudinaryConfigs.MAX_IMAGE_BYTES}MB)`, 400));
        // upload image
        console.log('Uploading new banner');
        const uploadRes = await uploadBufferToCloudinary(bannerFile, {
          folder: `events/${eventId}/banner`,
          resource_type: 'image',
          public_id: 'banner',
          quality: 'auto:good',
          fetch_format: 'auto',
          transformation: [
            { width: 1600, height: 900, crop: 'fill', gravity: 'auto' }
          ],
          overwrite: true
        })
        console.log(uploadRes);
        event.banner.url = uploadRes.secure_url;
        event.banner.public_id = uploadRes.public_id;
        // destroy prevous banner
        await event.save();
        try{
          cloudinary.uploader.destroy(prevBanner.public_id);
        }catch(err){
          next(err);
        }
        res.status(200).json(event);
    }catch(err){
        next(err);
    }
}

// delete media from gallery
exports.deleteGalleryMedia = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  const mediaPublicId = req.body.mediaPublicId;

  try{
    const event = await Event.findOne({_id:eventId, userId});
    if(!event) throw new AppError("Event Not Found", 404);
    const mediaToDelete = event.gallery.find(m=>m.public_id === mediaPublicId);
    if(!mediaToDelete) throw new AppError('Media Not Found', 404);
    cloudinary.uploader.destroy(mediaToDelete.public_id, {resource_type: mediaToDelete.type === 'image'?'image':'video'});
    event.gallery.pull(mediaToDelete);
    await event.save();
    res.status(200).json({message:'Media delete Succefully'})
  }catch(err){
    next(err);
  }
}
// add media to gallery
exports.addMediaTogallery = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;
  
  try {
    const file = req.file || null;
    if (!file) throw new AppError('No file uploaded', 400);

    const event = await Event.findOne({ _id: eventId, userId });
    if (!event) throw new AppError('Event Not Found', 404);

    if (event.gallery.length === cloudinaryConfigs.MAX_GALLERY_FILES)
      throw new AppError(`You cannot have more than ${cloudinaryConfigs.MAX_GALLERY_FILES} files in the gallery`, 400);

    if (event.gallery.filter(f => f.type === 'video').length === cloudinaryConfigs.MAX_VIDEOS_IN_GALLERY && isVideo(file))
      throw new AppError(`You cannot have more than ${cloudinaryConfigs.MAX_VIDEOS_IN_GALLERY} videos in gallery`, 400);

    let uploadedFile;
    if (isImage(file.mimetype)) {
      uploadedFile = await uploadBufferToCloudinary(file, {
        ...IMAGE_TRANSFORM,
        folder: `events/${eventId}/gallery`
      });
      event.gallery.push({ type: 'image', url: uploadedFile.secure_url, public_id: uploadedFile.public_id });
    } else if (isVideo(file.mimetype)) {
      uploadedFile = await uploadBufferToCloudinary(file, {
        ...VIDEO_UPLOAD_BASE,
        folder: `events/${eventId}/gallery`
      });
      event.gallery.push({ type: 'video', url: uploadedFile.secure_url, public_id: uploadedFile.public_id });
    } else {
      throw new AppError('Invalid File Format', 400);
    }

    await event.save();
    res.status(201).json(event);

  } catch (err) {
    next(err);
  }
};

exports.getEventStat = async (req, res, next) => {
  const userId = req.user.userId;
  const eventId = req.params.eventId;

  if(!eventId) return next(new AppError('event no found', 404));
  try{
    const event = await Event.findOne({userId, _id:eventId});
    if(!event) return next(new AppError('event not found', 404));
    const attendees = await Ticket.find({ eventId, status:'active' }).sort({createdAt:-1}).populate('userId');
    const totalCanceled = await Ticket.countDocuments({eventId, status:'canceled'});
    const earnings = (await Payment.find({eventId})).reduce((acc, val)=>acc + val.recievedAmount, 0);
    console.log(earnings)
    const stats = {
      totalAttendees:attendees.length,
      capacity:event.maxCapacity,
      attendees,
      totalCanceled,
      total:earnings,
      title: event.title
    }
    res.status(200).json(stats)
  }catch(err){
    next(err);
  }
}

exports.downloaAttendeesList = async (req, res, next) => {
  const eventId  = req.params.id;
  const userId = req.user.userId;

  try{
    const event = await Event.findOne({_id:eventId, userId});
    if(!event) return next(new AppError("Event not found", 404));
    const tickets = await Ticket.find({eventId, status:"active"});
    if(!tickets || tickets.length === 0) {
      return next(new AppError("No attendees for this event", 400));
    }
    const data = {
      event,
      tickets
    }
    const htmlContent = generateAttendessListTemplate(data);
    const pdfBuffer = await generatePdf(htmlContent);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${event.title}-AttendeesList.pdf"`
    });
    res.send(pdfBuffer);
  } catch(err) {
    console.log(err);
    next(new AppError("Internal server error", 500));
  }
}