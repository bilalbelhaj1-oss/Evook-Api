const nodemailer = require('nodemailer');

function createTransporter(){
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
    const secure = (process.env.SMTP_SECURE === 'true') || (port === 465);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !port || !user || !pass) {
        throw new Error('Missing SMTP config. Make sure SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS are set.');
    }
    
    return nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        greetingTimeout: 30000,
        connectionTimeout: 30000
    })
}

async function sendEmail(to, subject, text, html, pdfBuffer) {
    try{
        //const testAccount = await nodemailer.createTestAccount();
        const transporter = createTransporter();
        await transporter.verify();
        const from = process.env.FROM_EMAIL;
        const info = await transporter.sendMail({
            from,
            to,
            subject,
            text,
            html,
            attachments:[
            {
                filename:'ticket.pdf',
                content:pdfBuffer
            }
        ]

        })
    }catch(err){
        console.log(err)
    }
}

module.exports = {sendEmail};