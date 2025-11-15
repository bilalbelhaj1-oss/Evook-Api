const nodemailer = require('nodemailer')

const sendEmail = async  (from, to, subject, text ,html) => {
    const transporter = await nodemailer.createTransport(
        {
            host:'smpt.gmail.com',
            port: 465,
            secure: true
        }
    )

    const info = await transporter.sendMail({
        to,
        from,
        subject,
        text,
        html
    })
}