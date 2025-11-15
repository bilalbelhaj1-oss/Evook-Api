const cloudinary = require('../config/cloudinary');
const streamifier = require('streamifier');

// upload from the buffer to cloudinary
function uploadBufferToCloudinary(file, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (err, result) => (err ? reject(err) : resolve(result))
    );
    streamifier.createReadStream(file.buffer).pipe(stream);
  });
}

// simple configs for files validation
const cloudinaryConfigs = {
    MAX_GALLERY_FILES: 6,
    MAX_VIDEOS_IN_GALLERY: 3,
    MAX_IMAGE_BYTES: 10 * 1024 * 1024,   // 10 MB
    MAX_VIDEO_BYTES: 100 * 1024 * 1024, 
    MAX_VIDEO_SECONDS: 90
}

// image transform to optimize performance
const IMAGE_TRANSFORM = {
  folder: null,               // set at call time
  resource_type: 'image',
  quality: 'auto:good',       // let Cloudinary choose good quality
  fetch_format: 'auto',       // webp/avif when possible
  transformation: [
    { width: 1600, height: 900, crop: 'fill', gravity: 'auto' } // 16:9 hero style
  ]
};

// video transform (derived)
const VIDEO_UPLOAD_BASE = {
  folder: null, // set at call time
  resource_type: 'video'
};

// we’ll request a poster (thumbnail) url (no need to store it as an asset)
function videoPosterUrl(publicId, width = 800, height = 450) {
  return cloudinary.url(publicId, {
    resource_type: 'video',
    secure: true,
    format: 'jpg',
    transformation: [
      { width, height, crop: 'fill', gravity: 'auto' },
    ]
  });
}

// check if the file is a video
function isVideo(mimetype) {
  return mimetype?.startsWith('video/');
}

// check if the file is image
function isImage(mimetype) {
  return mimetype?.startsWith('image/');
}

module.exports = { uploadBufferToCloudinary, cloudinaryConfigs, IMAGE_TRANSFORM, VIDEO_UPLOAD_BASE, videoPosterUrl, isVideo, isImage };