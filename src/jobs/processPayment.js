const Ticket =  require('../models/Ticket');
const Event = require('../models/Event');
const Payment = require('../models/Payment');
const Notification =  require('../models/Nitification');

const { generateTicketHtml } = require('../utils/ticketTemplate');
const { generatePdf } = require('../utils/generatePdf');
const { sendEmail } = require('../utils/sendEmail');
const { uploadBufferToCloudinary } = require('../utils/uploadToCloudinary');
module.exports = (agenda) => {
    agenda.define('processPayment', async (job) => {
        console.log('reashed');
         console.log('Job triggered!', job.attrs);
        const { paymentIntentId } = job.attrs.data;

        const ticket = await Ticket.findOne({ paymentIntentId });

        if (!ticket || ticket.status === 'active') return;

        ticket.status = 'active';
        await ticket.save();

        const organizerData = await Event.findById(ticket.eventId).select('userId title');

        await Payment.create({
            recipientId: organizerData.userId,
            senderId: ticket.userId,
            amount: ticket.price,
            platformFees: Math.round(ticket.price * 0.02),
            recievedAmount: ticket.price - Math.round(ticket.price * 0.02),
            ticketId: ticket._id,
            status: 'success',
            operation: 'book',
            paymentIntentId
        });

        const html = generateTicketHtml({
            eventName: organizerData.title,
            userInfo: ticket.userInfo,
            ticketId: ticket._id,
            qrCodeUrl: ticket.QRcode,
            logoUrl: 'https://example.com/logo.png'
        });

        const pdfBuffer = await generatePdf(html);
        const cloudRes = await uploadBufferToCloudinary(
        { buffer: pdfBuffer },
         { folder: 'tickets', resource_type: 'raw', format:'pdf' }
        );
        console.log(cloudRes);
        ticket.ticketPdfUrl = { url: cloudRes.secure_url, publicId: cloudRes.public_id };
        await ticket.save();

        await sendEmail('bilal@gmail.com', 'Your Ticket', 'Here’s your ticket.', html, pdfBuffer);
        await Notification.create({
        userId: ticket.userId,
        type: 'success',
        title: 'Ticket Booked',
        message: 'Your ticket is ready!'
        });
        
    })
}