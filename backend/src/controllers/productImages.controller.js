import fs from 'fs';
import { db } from '../config/db.js';
import { publicUrlFor, publicMediaUrl, removeLocalFile } from '../config/uploads.js';

const MAX_IMAGES = 10;

// The first bytes of a real image file. The browser's "this is a JPEG" claim cannot be trusted on its own.
const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

const looksLikeImage = async (file) => {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const buffer = Buffer.alloc(12);
    await handle.read(buffer, 0, 12, 0);
    return Boolean(SIGNATURES[file.mimetype]?.(buffer));
  } finally {
    await handle.close();
  }
};

const discard = (files = []) =>
  Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));

const shape = (rows) =>
  rows.map(({ id, url, color }) => ({ id, url: publicMediaUrl(url), color: color ?? null }));

// Keeps products.image_url equal to the FIRST image. The products table and the shop
// already read that column, so they show the main image without any other change.
const syncCover = async (conn, productId) => {
  const [rows] = await conn.query(
    'SELECT id, url, color FROM product_images WHERE product_id = ? ORDER BY sort_order, id',
    [productId]
  );
  await conn.query('UPDATE product_images SET is_primary = (id = ?) WHERE product_id = ?', [
    rows[0]?.id ?? 0,
    productId,
  ]);
  await conn.query('UPDATE products SET image_url = ? WHERE id = ?', [rows[0]?.url ?? null, productId]);
  return rows;
};

// GET /api/products/:id/images
export const listImages = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const [[product]] = await db.query('SELECT id, image_url FROM products WHERE id = ?', [productId]);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const select = 'SELECT id, url, color FROM product_images WHERE product_id = ? ORDER BY sort_order, id';
    let [rows] = await db.query(select, [productId]);

    // An older product that only has the single image link: bring it into the list
    if (rows.length === 0 && product.image_url) {
      await db.query(
        'INSERT INTO product_images (product_id, url, sort_order, is_primary) VALUES (?, ?, 0, 1)',
        [productId, product.image_url]
      );
      [rows] = await db.query(select, [productId]);
    }

    res.json(shape(rows));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/products/:id/images  (multipart, field name "images")
export const addImages = async (req, res) => {
  const files = req.files || [];

  try {
    const productId = Number(req.params.id);

    if (files.length === 0) {
      return res.status(400).json({ message: 'Choose at least one image' });
    }

    const [[product]] = await db.query('SELECT id FROM products WHERE id = ?', [productId]);
    if (!product) {
      await discard(files);
      return res.status(404).json({ message: 'Product not found' });
    }

    for (const file of files) {
      if (!(await looksLikeImage(file))) {
        await discard(files);
        return res.status(400).json({ message: `"${file.originalname}" is not a valid JPG, PNG, or WebP image` });
      }
    }

    const [[stats]] = await db.query(
      'SELECT COUNT(*) AS total, COALESCE(MAX(sort_order), -1) AS last FROM product_images WHERE product_id = ?',
      [productId]
    );
    if (Number(stats.total) + files.length > MAX_IMAGES) {
      await discard(files);
      return res.status(400).json({ message: `A product can have up to ${MAX_IMAGES} images` });
    }

    // ImageManager sends one colour per file, in the same order as the files.
    let colors = [];
    try {
      colors = JSON.parse(req.body?.colors || '[]');
    } catch {
      colors = [];
    }
    const cleanColor = (value) => (value ? String(value).trim().slice(0, 50) || null : null);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('INSERT INTO product_images (product_id, url, color, sort_order) VALUES ?', [
        files.map((f, i) => [
          productId,
          publicUrlFor(f.filename),
          cleanColor(colors[i]),
          Number(stats.last) + 1 + i,
        ]),
      ]);
      const rows = await syncCover(conn, productId);
      await conn.commit();

      res.status(201).json({ added: files.length, images: shape(rows) });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    await discard(files);
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/products/:id/images/order   body: { order: [imageId, ...] }  (first = main image)
export const reorderImages = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const productId = Number(req.params.id);
    const { order } = req.body;

    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT id FROM product_images WHERE product_id = ? FOR UPDATE',
      [productId]
    );
    const ids = existing.map((r) => r.id);
    const sameSet = order.length === ids.length && order.every((id) => ids.includes(id)) && new Set(order).size === order.length;

    if (!sameSet) {
      await conn.rollback();
      return res.status(400).json({ message: 'The image list is out of date. Reopen the product and try again.' });
    }

    for (let i = 0; i < order.length; i++) {
      await conn.query('UPDATE product_images SET sort_order = ? WHERE id = ? AND product_id = ?', [
        i,
        order[i],
        productId,
      ]);
    }
    const rows = await syncCover(conn, productId);

    await conn.commit();
    res.json({ images: shape(rows) });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

// DELETE /api/products/:id/images/:imageId
export const deleteImage = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const productId = Number(req.params.id);
    const imageId = Number(req.params.imageId);

    await conn.beginTransaction();

    // "AND product_id = ?" stops an image id from another product being used here
    const [rows] = await conn.query(
      'SELECT id, url FROM product_images WHERE id = ? AND product_id = ? FOR UPDATE',
      [imageId, productId]
    );
    if (!rows[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Image not found' });
    }

    await conn.query('DELETE FROM product_images WHERE id = ?', [imageId]);
    const remaining = await syncCover(conn, productId);

    await conn.commit();
    await removeLocalFile(rows[0].url);

    res.json({ message: 'Image removed', images: shape(remaining) });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

// PATCH /api/products/:id/images/:imageId  body: { color }
// The tag tells the storefront which photos belong to which colour on the product page.
export const setImageColor = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const imageId = Number(req.params.imageId);
    const color = req.body?.color ? String(req.body.color).trim().slice(0, 50) || null : null;

    const [rows] = await db.query(
      'SELECT id FROM product_images WHERE id = ? AND product_id = ?',
      [imageId, productId]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Image not found' });

    await db.query('UPDATE product_images SET color = ? WHERE id = ? AND product_id = ?', [
      color,
      imageId,
      productId,
    ]);

    res.json({ message: 'Saved', color });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Runs BEFORE your existing "delete product" route. If that route succeeds, the product's
// image files are removed from disk too (the database rows disappear by themselves).
export const cleanupFilesOnProductDelete = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT url FROM product_images WHERE product_id = ?', [
      Number(req.params.id),
    ]);
    res.on('finish', () => {
      if (res.statusCode === 200) rows.forEach((r) => removeLocalFile(r.url));
    });
  } catch (err) {
    console.error('[images] cleanup setup failed:', err.message);
  }
  next();
};
