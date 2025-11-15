const qrcode = require('qrcode');

const generateQrCode = async (text) => {
    try{
        const url = await qrcode.toDataURL(text);
        return url;
    }catch(err){
        console.error("Error generating QR code:", err);
        throw err;
    }
}

module.exports = {generateQrCode};