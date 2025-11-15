const multer =  require('multer');

// store files in memory buffer
const storage = multer.memoryStorage();

function fileFilter(_, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
    if (allowed.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('File type not allowed'), false);
    }
}
const upload = multer({ storage, fileFilter, limits: { fileSize: 100 * 1024 * 1024 }});
module.exports = upload;