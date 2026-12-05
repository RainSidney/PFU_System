import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import { looksLikeImage } from '../utils/imageCheck.js';

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// Builds an upload middleware for one folder and one form field name.
//   dir       where the files are saved
//   field     the form field the files arrive in ("photos", "images", ...)
//   maxFiles  how many files one request may carry
// Files are saved with random names, checked by their real contents, and DELETED AUTOMATICALLY
// if the request ends with an error (for example a failed validation), so nothing is left behind.
export const imageUpload = ({ dir, field, maxFiles = 5, maxBytes = 5 * 1024 * 1024 }) => {
  const uploader = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, dir),
      filename: (req, file, cb) =>
        cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${EXT[file.mimetype]}`),
    }),
    limits: { fileSize: maxBytes, files: maxFiles },
    fileFilter: (req, file, cb) => {
      if (EXT[file.mimetype]) return cb(null, true);
      const err = new Error('Only JPG, PNG, or WebP images are allowed');
      err.code = 'BAD_TYPE';
      cb(err);
    },
  }).array(field, maxFiles);

  return (req, res, next) => {
    uploader(req, res, async (err) => {
      if (err) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? `Each image must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller`
            : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
            ? `You can upload up to ${maxFiles} images`
            : err.code === 'BAD_TYPE'
            ? err.message
            : 'The upload failed';
        return res.status(400).json({ message });
      }

      const files = req.files || [];
      if (files.length > 0) {
        res.on('finish', () => {
          if (res.statusCode >= 400) files.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
        });

        for (const file of files) {
          if (!(await looksLikeImage(file))) {
            return res.status(400).json({ message: `"${file.originalname}" is not a valid JPG, PNG, or WebP image` });
          }
        }
      }

      next();
    });
  };
};
