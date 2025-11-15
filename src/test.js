require('dotenv').config(); // make sure to load env

const { generateTicketHtml } = require('./utils/ticketTemplate');
const { generateQrCode } = require('./utils/generateQrCode');
const { generatePdf } = require('./utils/generatePdf');
const { sendEmail } = require('./utils/sendEmail');
const { uploadBufferToCloudinary } = require('./utils/uploadToCloudinary');

async function test() {
  try {
    const qrCodeUrl = await generateQrCode('this is justa test text'); // ✅ await here
    const template = generateTicketHtml({
      eventName: "test event",
      userInfo: { firstName: 'bilal', lastName: "belhaj" },
      ticketId: 'idwdiwjdjh1121',
      qrCodeUrl,
      logoUrl: 'test.png'
    });

    const pdfBuffer = await generatePdf(template);

    const res = await uploadBufferToCloudinary(
      { buffer: pdfBuffer },
      { folder: 'tickets', resource_type: 'raw' }
    );
    console.log("Cloudinary upload result:", res);

    await sendEmail(
      "bilal@gmmail.com",
      'test email',
      'this is your ticket',
      template,
      pdfBuffer
    );
  } catch (err) {
    console.error("Error in test function:", err);
  }
}

test();
