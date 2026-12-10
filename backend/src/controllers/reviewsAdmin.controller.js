import { db } from '../config/db.js';
import { publicMediaUrl } from '../config/uploads.js';
import { removeReviewFile } from '../config/uploadDirs.js';

// ---------- GET /api/reviews?status=&rating=&q=  (staff and admin) ----------
export const listReviews = async (req, res) => {
  try {
    const q = req.query;
    const where = ['1 = 1'];
    const params = [];

    if (['published', 'hidden'].includes(q.status)) {
      where.push('r.status = ?');
      params.push(q.status);
    }
    if (['1', '2', '3', '4', '5'].includes(q.rating)) {
      where.push('r.rating = ?');
      params.push(Number(q.rating));
    }
    const text = String(q.q || '').trim().slice(0, 80);
    if (text) {
      where.push(
        `(p.product_name LIKE ? OR r.title LIKE ? OR r.body LIKE ? OR CONCAT(c.first_name, ' ', c.last_name) LIKE ?)`
      );
      params.push(`%${text}%`, `%${text}%`, `%${text}%`, `%${text}%`);
    }

    const [rows] = await db.query(
      `SELECT r.id, r.rating, r.title, r.body, r.status, r.moderation_note, r.created_at,
              p.id AS product_id, p.product_name,
              CONCAT(c.first_name, ' ', c.last_name) AS customer_name, c.email AS customer_email
       FROM product_reviews r
       JOIN products p ON p.id = r.product_id
       JOIN customers c ON c.id = r.customer_id
       WHERE ${where.join(' AND ')}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 500`,
      params
    );

    let images = {};
    if (rows.length > 0) {
      const [imgRows] = await db.query(
        'SELECT review_id, url FROM product_review_images WHERE review_id IN (?) ORDER BY sort_order, id',
        [rows.map((r) => r.id)]
      );
      images = imgRows.reduce((acc, r) => {
        (acc[r.review_id] ||= []).push(publicMediaUrl(r.url));
        return acc;
      }, {});
    }

    res.json(rows.map((r) => ({ ...r, images: images[r.id] || [] })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- PATCH /api/reviews/:id   body: { status: 'published' | 'hidden', note? } ----------
export const moderateReview = async (req, res) => {
  try {
    const { status, note } = req.body;
    const [result] = await db.query(
      'UPDATE product_reviews SET status = ?, moderation_note = ?, moderated_by = ? WHERE id = ?',
      [status, status === 'hidden' ? note || null : null, req.user.id, Number(req.params.id)]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Review not found' });
    res.json({ message: status === 'hidden' ? 'Review hidden' : 'Review is visible again' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- DELETE /api/reviews/:id  (admin only) ----------
export const deleteReview = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await db.query('SELECT id FROM product_reviews WHERE id = ?', [id]);
    if (!rows[0]) return res.status(404).json({ message: 'Review not found' });

    const [images] = await db.query('SELECT url FROM product_review_images WHERE review_id = ?', [id]);
    await db.query('DELETE FROM product_reviews WHERE id = ?', [id]);
    await Promise.all(images.map((i) => removeReviewFile(i.url)));

    res.json({ message: 'Review deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
