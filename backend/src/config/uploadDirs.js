import fs from 'fs';
import path from 'path';
import { UPLOADS_ROOT } from './uploads.js';

// Review photos are public (shown on the product page), so they live inside the served uploads folder.
export const REVIEW_DIR = path.join(UPLOADS_ROOT, 'reviews');

// Return photos are private: they sit OUTSIDE the served folder and can only be opened through staff-only routes.
export const RETURN_DIR = path.resolve(UPLOADS_ROOT, '..', 'private-uploads', 'returns');

fs.mkdirSync(REVIEW_DIR, { recursive: true });
fs.mkdirSync(RETURN_DIR, { recursive: true });

const publicBase = () =>
  (process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');

export const reviewUrlFor = (filename) => `${publicBase()}/uploads/reviews/${filename}`;

// Deletes a review photo, but ONLY if the link points at our own reviews folder
export const removeReviewFile = async (url) => {
  const prefix = `${publicBase()}/uploads/reviews/`;
  if (!url || !url.startsWith(prefix)) return;
  try {
    await fs.promises.unlink(path.join(REVIEW_DIR, path.basename(url.slice(prefix.length))));
  } catch {
    // already gone
  }
};
