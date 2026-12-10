import { db } from '../config/db.js';
import { publicMediaUrl } from '../config/uploads.js';
import { reviewUrlFor, removeReviewFile } from '../config/uploadDirs.js';
import { sendError, HttpError } from '../utils/httpError.js';

const SORTS = {
  newest: 'r.created_at DESC, r.id DESC',
  highest: 'r.rating DESC, r.created_at DESC',
  lowest: 'r.rating ASC, r.created_at DESC',
};

const attachImages = async (reviews) => {
  if (reviews.length === 0) return {};
  const [rows] = await db.query(
    'SELECT review_id, url FROM product_review_images WHERE review_id IN (?) ORDER BY sort_order, id',
    [reviews.map((r) => r.id)]
  );
  return rows.reduce((acc, r) => {
    (acc[r.review_id] ||= []).push(publicMediaUrl(r.url));
    return acc;
  }, {});
};

// ---------- PUBLIC: GET /api/store/products/:id/reviews?page=&limit=&sort= ----------
export const listProductReviews = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 5));
    const order = SORTS[req.query.sort] || SORTS.newest;

    const [[s]] = await db.query(
      `SELECT COUNT(*) AS total, COALESCE(AVG(rating), 0) AS average,
              COALESCE(SUM(rating = 1), 0) AS r1, COALESCE(SUM(rating = 2), 0) AS r2,
              COALESCE(SUM(rating = 3), 0) AS r3, COALESCE(SUM(rating = 4), 0) AS r4,
              COALESCE(SUM(rating = 5), 0) AS r5
       FROM product_reviews WHERE product_id = ? AND status = 'published'`,
      [productId]
    );

    // Only the first name and the first letter of the last name are shown
    const [rows] = await db.query(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at,
              CONCAT(c.first_name, ' ', UPPER(LEFT(c.last_name, 1)), '.') AS author
       FROM product_reviews r
       JOIN customers c ON c.id = r.customer_id
       WHERE r.product_id = ? AND r.status = 'published'
       ORDER BY ${order}
       LIMIT ? OFFSET ?`,
      [productId, limit, (page - 1) * limit]
    );
    const images = await attachImages(rows);

    res.json({
      summary: {
        total: Number(s.total),
        average: Math.round(Number(s.average) * 10) / 10,
        distribution: { 1: Number(s.r1), 2: Number(s.r2), 3: Number(s.r3), 4: Number(s.r4), 5: Number(s.r5) },
      },
      data: rows.map((r) => ({ ...r, images: images[r.id] || [] })),
      page,
      limit,
    });
  } catch (err) {
    sendError(res, err, 'listProductReviews');
  }
};

// Has this customer received the product? (a completed order that contains one of its variants)
const hasReceivedProduct = async (customerId, productId) => {
  const [rows] = await db.query(
    `SELECT 1 FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     JOIN product_variants v ON v.id = oi.variant_id
     WHERE o.customers_id = ? AND o.status = 'completed' AND v.product_id = ?
     LIMIT 1`,
    [customerId, productId]
  );
  return rows.length > 0;
};

// ---------- CUSTOMER: GET /api/customer/products/:id/review-status ----------
export const reviewStatus = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const purchased = await hasReceivedProduct(req.customer.id, productId);

    const [mine] = await db.query(
      `SELECT id, rating, title, body, status, created_at
       FROM product_reviews WHERE product_id = ? AND customer_id = ?`,
      [productId, req.customer.id]
    );
    const images = await attachImages(mine);

    res.json({
      purchased,
      has_reviewed: mine.length > 0,
      can_review: purchased && mine.length === 0,
      my_review: mine[0] ? { ...mine[0], images: images[mine[0].id] || [] } : null,
    });
  } catch (err) {
    sendError(res, err, 'reviewStatus');
  }
};

// ---------- CUSTOMER: POST /api/customer/products/:id/reviews  (multipart: rating, title, body, images) ----------
export const createReview = async (req, res) => {
  const files = req.files || [];

  try {
    const productId = Number(req.params.id);
    const { rating, title, body } = req.body;

    const [products] = await db.query('SELECT id FROM products WHERE id = ?', [productId]);
    if (products.length === 0) throw new HttpError(404, 'Product not found');

    if (!(await hasReceivedProduct(req.customer.id, productId))) {
      throw new HttpError(403, 'Only customers who received this product can review it');
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        'INSERT INTO product_reviews (product_id, customer_id, rating, title, body) VALUES (?, ?, ?, ?, ?)',
        [productId, req.customer.id, rating, title || null, body || null]
      );

      if (files.length > 0) {
        await conn.query('INSERT INTO product_review_images (review_id, url, sort_order) VALUES ?', [
          files.map((f, i) => [result.insertId, reviewUrlFor(f.filename), i]),
        ]);
      }

      await conn.commit();
      res.status(201).json({ id: result.insertId, message: 'Thank you for your review!' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return sendError(res, new HttpError(409, 'You already reviewed this product'));
    }
    sendError(res, err, 'createReview');
  }
};

// ---------- CUSTOMER: DELETE /api/customer/reviews/:id  (their own review) ----------
export const deleteMyReview = async (req, res) => {
  try {
    const id = Number(req.params.id);

    // "AND customer_id = ?" is what stops one customer deleting another's review
    const [rows] = await db.query('SELECT id FROM product_reviews WHERE id = ? AND customer_id = ?', [
      id,
      req.customer.id,
    ]);
    if (!rows[0]) throw new HttpError(404, 'Review not found');

    const [images] = await db.query('SELECT url FROM product_review_images WHERE review_id = ?', [id]);
    await db.query('DELETE FROM product_reviews WHERE id = ?', [id]);
    await Promise.all(images.map((i) => removeReviewFile(i.url)));

    res.json({ message: 'Your review was deleted' });
  } catch (err) {
    sendError(res, err, 'deleteMyReview');
  }
};
