const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const User = require('../models/User');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const agenda = require('../config/agenda');
const {generateQrCode} = require('../utils/generateQrCode');
const {sendEmail} = require('../utils/sendEmail');
const {generateTicketHtml} = require('../utils/ticketTemplate');
const {generatePdf} = require('../utils/generatePdf');
const { generatePaymentsTemplate } = require('../utils/paymentsTemplate');
async function processTicketAfterPayment(ticket) {
  ticket.status = 'active';
  const qrCodeText = JSON.stringify({
      firstName: ticket.userInfo.firstName,
      lastName: ticket.userInfo.lastName,
      email: ticket.userInfo.email,
      ticketId: ticket._id
  });
  ticket.QRcode = await generateQrCode(qrCodeText);

  const eventData = await Event.findById(ticket.eventId);
  const html = generateTicketHtml({
      eventData,
      ticket,
      theme: eventData.tickets.find(t=>t.name === ticket.ticketType).theme,
  });
  const pdfBuffer = await generatePdf(html);
  ticket.pdf = { data: Buffer.from(pdfBuffer), contentType: 'application/pdf' };
  await ticket.save();
  await sendEmail(
      ticket.userInfo.email,
      "Your Ticket",
      `Here is your booked ticket for ${eventData.title} event`,
      html,
      pdfBuffer
  );
  await Notification.create({
      userId: ticket.userId,
      type: 'success',
      title: 'Ticket Booked',
      message: `Your ticket for ${eventData.title} event is ready!`,
  });
}

exports.bookTicket = async (req, res, next) => {
    const userId = req.user.userId;
    const eventId = req.params.eventId;
    const ticketId = req.params.ticketId;

    try {
        // Find event
        const event = await Event.findById(eventId).populate('userId', 'stripeAccountId');
        if (!event) throw new AppError('Event Not Found', 404);

        // Find requested ticket type
        const ticket = event.tickets.find(t => t.ticketId.toString() === ticketId);
        if (!ticket) throw new AppError('Ticket Not Found', 404);
        if (ticket.stock < 1) throw new AppError(`${ticket.type} Tickets are out of stock`, 400);

        const userTicket = new Ticket({
            userId,
            eventId,
            price:ticket.price,
            ticketId,
            userInfo: req.body,
            ticketType:ticket.name
        });

        if(ticket.price === 0) {
          await processTicketAfterPayment(userTicket);
          return res.status(200).json({
            userTicket,
            payment:false
          })
        }
        // Create Stripe PaymentIntent
        const paymentIntent = await stripe.paymentIntents.create({
            amount: ticket.price * 100,
            currency: 'usd',
            application_fee_amount: Math.round(ticket.price * 0.02 * 100),
            transfer_data: { destination: event.userId.stripeAccountId },
        });
        userTicket.paymentIntentId = paymentIntent.id;
        await userTicket.save();

        res.status(201).json({
            userTicket,
            payment:true,
            client_secret: paymentIntent.client_secret
        });

    } catch (err) {
        next(err);
    }
};

exports.confirmBooking = async (req, res, next) => {
    const userId = req.user.userId;
    const ticketId = req.params.ticketId;

    try {
        const ticket = await Ticket.findById(ticketId);
        if (!ticket) throw new AppError('Ticket Not Found', 404);

        ticket.status = 'active';
        const qrcodetext = JSON.stringify({
            firstName: ticket.userInfo.firstName,
            lastName: ticket.userInfo.lastName,
            email: ticket.userInfo.email,
            ticketId: ticket._id
        });
        const qrCodeUrl = await generateQrCode(qrcodetext);
        ticket.QRcode = qrCodeUrl;
        await ticket.save();
        // Respond instantly to frontend
        res.status(200).json({
            message: 'Payment received. Your ticket is being processed. You will receive an email shortly.',
            ticket
        });

    } catch (err) {
        next(err);
    }
};

exports.cancelBooking = async (req, res, next) => {
    const userId = req.user.userId;
    const ticketId = req.params.ticketId;
    try {
        const ticket = await Ticket.findOne({ _id: ticketId, userId }).populate('eventId', 'title');
        if (!ticket) throw new AppError('Ticket Not Found', 404);

        if (ticket.status !== 'active') throw new AppError('Ticket is no longer active', 400);
        if(ticket.paymentIntentId){
          // Refund via Stripe
          const refund = await stripe.refunds.create({ payment_intent: ticket.paymentIntentId });
          // Log refund payment
          await Payment.create({
              recipientId: userId,
              amount: ticket.price,
              recievedAmount: ticket.price,
              platformFees: 0,
              status: 'success',
              operation: 'refunded',
              ticketId: ticket._id
          });
        } 
        ticket.status = 'canceled';
        await ticket.save();
        // Notify user
        await Notification.create({
            userId,
            type: 'info',
            title: 'Ticket Canceled',
            message: `You have canceled your ticket for the ${ticket.eventId.title} event.`
        });

        res.status(200).json({message:'Your ticket is canceled'});

    } catch (err) {
        next(err);
    }
};

exports.getTicket = async (req, res, next) => {
    const userId = req.params.userId;
    const ticketId = req.params.ticketId;

    try {
        const ticket = await Ticket.findOne({ _id: ticketId, userId });
        if (!ticket) throw new AppError('Ticket Not Found', 404);

        res.status(200).json(ticket);

    } catch (err) {
        next(err);
    }
};

exports.deleteTicket = async (req, res, next) => {
  const userId = req.res.userId;
  const ticketId = req.params.ticketId;

  try{
    const deletedTicket = await Ticket.findByIdAndDelete(ticketId);
    if(!deletedTicket) return next(new AppError('Ticket Not found', 404));
    return res.status(200).json(deletedTicket);
  }catch(err){
    next(err);
  }
}

exports.downloadTicket = async (req, res, next) =>{
  const ticketId = req.params.id;
  try{
    const ticket = await Ticket.findById(ticketId);
    console.log('ticket: ', ticket)
    if(!ticket || !ticket.pdf || !ticket.pdf.data) return next(new AppError('Ticket not found or pdf not avaialable'));

    res.set({
      'Content-Type':'application/pdf',
      'Content-Disposition':`attachment; filename="ticket_${ticket._id}.pdf"`
    })
    res.send(ticket.pdf.data);
  } catch(err){
    next(err);
  }
}

exports.testWebHook = async (req, res, next) => {
    res.status(200).json({message:'done'});

    try{
        await agenda.now('processPayment', { paymentIntentId: "pi_3S3GfLAKSCxbaBgg1FgeDid9" });
    }catch(err){
        console.error(err);
    }
}

exports.stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,                
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("❌ Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Respond to Stripe immediately
  res.json({ received: true });

  try {
    if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object;

      const ticket = await Ticket.findOne({
        paymentIntentId: paymentIntent.id,
      });
      if (!ticket || ticket.status === "active") return;
      const organizerData = await Event.findById(ticket.eventId).select("userId");
      await Payment.create({
        recipientId: organizerData.userId,
        senderId: ticket.userId,
        amount: ticket.price,
        platformFees: Math.round(ticket.price * 0.02),
        recievedAmount: ticket.price - Math.round(ticket.price * 0.02),
        ticketId: ticket._id,
        status: "success",
        operation: "book",
        paymentIntentId: paymentIntent.id,
        eventId:ticket.eventId
      });

      await processTicketAfterPayment(ticket);
    }
  } catch (err) {
    console.error("Webhook async processing error:", err);
  }
};

exports.getPaymentsHistory = async (req, res, next) => {
  const userId = req.user.userId;
  const { page=1, limit=5, status, from, to } = req.query;
  try{
    let query = {recipientId:userId};
    if(status){
      query.status = status;
    }
    if(from && to){
      query.createdAt = { $gte: new Date(from), $lte: new Date(to) };
    }
    const total = await Payment.countDocuments(query);
    const payments = await Payment.find(query)
    .skip((page - 1) * limit)
    .populate('senderId', '-password')
    .populate('recipientId', '-password')
    .populate('eventId', 'title')
    .sort({ createdAt: -1 })
    .limit(Number(limit))
    res.status(200).json({
      total,
      pages: Math.ceil(total / limit),
      page:Number(page),
      count:payments.length,
      payments
    })
  }catch(err){
    next(err);
  }
}

exports.getPaymentDetails =  async  (req, res, next) => {
  const { id } = req.params;

  try{
    const payment = await Payment.findById(id)
      .populate('recipientId', 'firstName lastName email')
      .populate('senderId', 'firstName lastName email')
      .populate('eventId', 'title banner')
      .populate('ticketId', 'ticketType')
      .lean()
    if(!payment) return next(new AppError('Payment Not found', 404))
    res.json(payment)
  }catch(err){
    next(err);
  }
}

exports.downloadPaymentsList = async (req, res, next) => {
  const userId = req.user.userId;

  try{
    const payments = await Payment.find({recipientId:userId}).populate('recipientId', 'firstName lastName email').populate('senderId', 'firstName lastName email');
    console.log(payments);
    if(!payments || payments.length === 0) {
      return next(new AppError("There is no payments yet", 400));
    }else {
      const htmlContent = generatePaymentsTemplate(payments);
      const pdfBuffer = await  generatePdf(htmlContent);
      res.set({
      'Content-Type':'application/pdf',
      'Content-Disposition':`attachment; filename="paymentsHistory.pdf"`
      })
      res.send(pdfBuffer);
    }
  }catch(err){
    console.log(err);
    next(new AppError('Internal server error', 500));
  }
}
