import { db } from '../config/db.js';
import { getSettings, publicSettings } from '../services/settings.js';
import { loadLines, totalsFor, toPublicLine, MAX_PER_LINE } from '../services/orders.service.js';
import { notifyContactMessage } from '../services/email.js';
import { sendError } from '../utils/httpError.js';
import { HttpError } from '../utils/httpError.js';
import { publicMediaUrl } from '../config/uploads.js';

const SIZE_ORDER = ['One Size', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const sizeRank = (s) => {
  const i = SIZE_ORDER.indexOf(s);
  return i === -1 ? 99 : i;
};

const shapeProduct = (p) => {
  const price = Number(p.price);
  const sale = p.sale_price != null && Number(p.sale_price) < price ? Number(p.sale_price) : null;
  return {
    id: p.id,
    name: p.name,
    price,
    sale_price: sale,
    effective_price: sale ?? price,
    image_url: publicMediaUrl(p.image_url),
    category_name: p.category_name,
    in_stock: Number(p.total_stock) > 0,
    is_featured: Boolean(p.is_featured),
  };
};

export const listProducts = async (req, res) => {
  try {
    const q = req.query;
    const page = Math.max(1, parseInt(q.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(q.limit, 10) || 12));

    const where = ['p.is_active = 1'];
    const params = [];

    if (q.search) {
      where.push('p.product_name LIKE ?');
      params.push(`%${String(q.search).slice(0, 80)}%`);
    }
    if (q.category && Number(q.category)) {
      where.push('p.category_id = ?');
      params.push(Number(q.category));
    }
    if (q.minPrice && Number(q.minPrice) >= 0) {
      where.push('COALESCE(p.sale_price, p.price) >= ?');
      params.push(Number(q.minPrice));
    }
    if (q.maxPrice && Number(q.maxPrice) > 0) {
      where.push('COALESCE(p.sale_price, p.price) <= ?');
      params.push(Number(q.maxPrice));
    }
    if (q.size || q.color) {
      const conds = ['x.product_id = p.id', 'x.stock > 0'];
      if (q.size) {
        conds.push('x.size = ?');
        params.push(String(q.size));
      }
      if (q.color) {
        conds.push('x.color = ?');
        params.push(String(q.color));
      }
      where.push(`EXISTS (SELECT 1 FROM product_variants x WHERE ${conds.join(' AND ')})`);
    }
    if (q.featured === '1') where.push('p.is_featured = 1');

    const orderBy =
      q.sort === 'price_asc'
        ? 'COALESCE(p.sale_price, p.price) ASC, p.id DESC'
        : q.sort === 'price_desc'
        ? 'COALESCE(p.sale_price, p.price) DESC, p.id DESC'
        : 'p.created_at DESC, p.id DESC';

    const whereSql = where.join(' AND ');

    const [[countRow]] = await db.query(
      `SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`,
      params
    );

    // On the shop's colour filter, show the photo tagged with that colour (fallback: the cover).
    const coverSql = q.color
      ? `COALESCE((SELECT pi.url FROM product_images pi
                    WHERE pi.product_id = p.id AND pi.color = ?
                    ORDER BY pi.sort_order, pi.id LIMIT 1), p.image_url)`
      : 'p.image_url';
    const coverParams = q.color ? [String(q.color)] : [];

    const [rows] = await db.query(
      `SELECT p.id, p.product_name AS name, p.price, p.sale_price, ${coverSql} AS image_url, p.is_featured,
              c.category_name, COALESCE(SUM(v.stock), 0) AS total_stock
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       WHERE ${whereSql}
       GROUP BY p.id, c.category_name
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...coverParams, ...params, limit, (page - 1) * limit]
    );

    res.json({ data: rows.map(shapeProduct), page, limit, total: Number(countRow.total) });
  } catch (err) {
    sendError(res, err, 'listProducts');
  }
};

export const getProduct = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) throw new HttpError(404, 'Product not found');

    const [rows] = await db.query(
      `SELECT p.id, p.product_name AS name, p.product_description AS description, p.price, p.sale_price,
              p.image_url, p.is_featured, p.category_id, p.meta_description, c.category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? AND p.is_active = 1`,
      [id]
    );
    const p = rows[0];
    if (!p) throw new HttpError(404, 'Product not found');

    const [variantRows] = await db.query(
      'SELECT id, size, color, stock, low_stock_threshold FROM product_variants WHERE product_id = ? ORDER BY id',
      [id]
    );

    // Exact stock is never exposed: only a status, a small purchase cap, and "left" when it is low
    const variants = variantRows.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      status: v.stock <= 0 ? 'sold_out' : v.stock <= v.low_stock_threshold ? 'low' : 'in_stock',
      max_quantity: Math.min(Math.max(v.stock, 0), MAX_PER_LINE),
      left: v.stock > 0 && v.stock <= v.low_stock_threshold ? v.stock : null,
    }));

    const sizes = [...new Set(variants.map((v) => v.size))].sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b));
    const colors = [...new Set(variants.map((v) => v.color))];

    const [imageRows] = await db.query(
      'SELECT url, color FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order, id',
      [id]
    );
    // { url, color }: the storefront groups photos by the colour the customer picks.
    const images = imageRows.length
      ? imageRows.map((i) => ({ url: publicMediaUrl(i.url), color: i.color || null }))
      : p.image_url
      ? [{ url: publicMediaUrl(p.image_url), color: null }]
      : [];

    const [relatedRows] = await db.query(
      `SELECT p.id, p.product_name AS name, p.price, p.sale_price, p.image_url, p.is_featured,
              c.category_name, COALESCE(SUM(v.stock), 0) AS total_stock
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       WHERE p.is_active = 1 AND p.id <> ? AND p.category_id <=> ?
       GROUP BY p.id, c.category_name
       ORDER BY p.created_at DESC
       LIMIT 4`,
      [id, p.category_id]
    );

    res.json({
      ...shapeProduct({ ...p, total_stock: variants.reduce((s, v) => s + v.max_quantity, 0) }),
      description: p.description,
      meta_description: p.meta_description,
      images,
      sizes,
      colors,
      variants,
      related: relatedRows.map(shapeProduct),
    });
  } catch (err) {
    sendError(res, err, 'getProduct');
  }
};

export const listCategories = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.category_name AS name FROM categories c
       WHERE EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.is_active = 1)
       ORDER BY c.category_name`
    );
    res.json(rows);
  } catch (err) {
    sendError(res, err, 'listCategories');
  }
};

export const getFilters = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT DISTINCT v.size, v.color
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE p.is_active = 1 AND v.stock > 0`
    );
    const sizes = [...new Set(rows.map((r) => r.size))].sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b));
    const colors = [...new Set(rows.map((r) => r.color))].sort();
    res.json({ sizes, colors });
  } catch (err) {
    sendError(res, err, 'getFilters');
  }
};

export const getStoreSettings = async (req, res) => {
  try {
    res.json(publicSettings(await getSettings()));
  } catch (err) {
    sendError(res, err, 'getStoreSettings');
  }
};

// Re-prices the cart from the database and reports anything that changed
export const validateCart = async (req, res) => {
  try {
    const lines = await loadLines(db, req.body.items);
    const settings = await getSettings();
    const t = totalsFor(lines, settings);

    res.json({
      lines: lines.map(toPublicLine),
      subtotal: t.subtotal / 100,
      shipping_fee: t.shipping / 100,
      total: t.total / 100,
      free_shipping_threshold: Number(settings.free_shipping_threshold) || 0,
      ok: lines.length > 0 && lines.every((l) => l.ok),
    });
  } catch (err) {
    sendError(res, err, 'validateCart');
  }
};

export const submitContact = async (req, res) => {
  try {
    const { name, email, message } = req.body;
    await db.query('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)', [
      name,
      email,
      message,
    ]);

    const settings = await getSettings();
    if (settings.support_email) {
      notifyContactMessage({ to: settings.support_email, name, email, message });
    }

    res.status(201).json({ message: 'Thanks! We received your message and will reply soon.' });
  } catch (err) {
    sendError(res, err, 'submitContact');
  }
};
