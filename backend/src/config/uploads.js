import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS_ROOT = path.resolve(here, '../../uploads'); // backend/uploads
export const PRODUCT_DIR = path.join(UPLOADS_ROOT, 'products');

fs.mkdirSync(PRODUCT_DIR, { recursive: true });

// The address browsers use to reach this API (images are served from /uploads on the same host)
const publicBase = () =>
  (process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');

export const publicUrlFor = (filename) => `${publicBase()}/uploads/products/${filename}`;

// Turns a stored URL back into a file path, but ONLY when it points at our own uploads folder
const localPathFor = (url) => {
  const prefix = `${publicBase()}/uploads/products/`;
  if (!url || !url.startsWith(prefix)) return null;
  return path.join(PRODUCT_DIR, path.basename(url.slice(prefix.length)));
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
