import multer from 'multer';
import crypto from 'crypto';
import { PRODUCT_DIR } from '../config/uploads.js';

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PRODUCT_DIR),
  // Random names: the original file name is never used, so nobody can overwrite or guess files
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${EXT[file.mimetype]}`),
});

const uploader = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (EXT[file.mimetype]) return cb(null, true);
    const err = new Error('Only JPG, PNG, or WebP images are allowed');
    err.code = 'BAD_TYPE';
    cb(err);
  },
}).array('images', 10);

// Wraps multer so every problem becomes a clean 400 JSON message instead of a crash
export const uploadImages = (req, res, next) => {
  uploader(req, res, (err) => {
    if (!err) return next();

    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 5 MB or smaller'
        : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
        ? 'You can upload up to 10 images at a time'
        : err.code === 'BAD_TYPE'
        ? err.message
        : 'The upload failed';

    res.status(400).json({ message });
  });
};
