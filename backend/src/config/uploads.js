import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS_ROOT = path.resolve(here, '../../uploads'); // backend/uploads
export const PRODUCT_DIR = path.join(UPLOADS_ROOT, 'products');

fs.mkdirSync(PRODUCT_DIR, { recursive: true });

// Every origin that can point at this API's own uploads folder. Old rows may
// still contain absolute URLs written by a previous deployment.
const uploadOrigins = () => {
  const base = (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');
  return [
    base,
    `http://localhost:${process.env.PORT || 5000}`,
    `http://127.0.0.1:${process.env.PORT || 5000}`,
  ].filter(Boolean);
};

const isOwnOrigin = (prefix) =>
  prefix === '' ||
  uploadOrigins().includes(prefix) ||
  /^https?:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/i.test(prefix);

// True when the URL points inside THIS project's served uploads folder.
export const ownsUploadUrl = (url) => {
  const value = String(url || '');
  const marker = value.indexOf('/uploads/');
  return marker !== -1 && isOwnOrigin(value.slice(0, marker));
};

// Stored links can be absolute (localhost, an IP, an old domain) or relative.
// Return our own upload links origin-relative so the same database works on
// localhost, a Lightsail IP, or a real domain without rewriting any rows.
export const publicMediaUrl = (url) => {
  if (!url) return url;

  const value = String(url);
  const marker = value.indexOf('/uploads/');
  if (marker === -1 || !isOwnOrigin(value.slice(0, marker))) return value;

  return value.slice(marker);
};

// New files are stored relative to whichever host serves the application.
export const publicUrlFor = (filename) => `/uploads/products/${filename}`;

// Turns a stored URL back into a file path, but ONLY when it points at our own
// products uploads folder.
const localPathFor = (url) => {
  const value = String(url || '');
  const marker = '/uploads/products/';
  const markerAt = value.indexOf(marker);
  if (markerAt === -1 || !isOwnOrigin(value.slice(0, markerAt))) return null;

  return path.join(PRODUCT_DIR, path.basename(value.slice(markerAt + marker.length)));
};

export const removeLocalFile = async (url) => {
  const file = localPathFor(url);
  if (!file) return; // an external link: nothing of ours to delete
  try {
    await fs.promises.unlink(file);
  } catch {
    // already gone
  }
};
