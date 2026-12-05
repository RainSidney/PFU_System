import { db } from './config/db.js';
import { verifyToken } from './middleware/auth.js';
import { audit } from './middleware/audit.js';

const one = async (sql, params) => {
  const [rows] = await db.query(sql, params);
  return rows[0] || null;
};
const idFrom = (path, re) => {
  const m = path.match(re);
  return m ? Number(m[1]) : null;
};

// ---------- orders ----------
const orderStatusRule = {
  before: (req) => one('SELECT status, order_number FROM orders WHERE id = ?', [req.params.id]),
  describe: (req, body, ctx) => ({
    action: 'order_status',
    entityType: 'order',
    entityId: Number(req.params.id),
    summary: `Order ${ctx?.order_number || `#${req.params.id}`}: ${ctx?.status || '?'} -> ${req.body.status}`,
    details: { from: ctx?.status || null, to: req.body.status },
  }),
};

const orderPaymentRule = {
  before: (req) => one('SELECT order_number, total_amount, payment_method FROM orders WHERE id = ?', [req.params.id]),
  describe: (req, body, ctx) => {
    const ref = ctx?.order_number || `#${req.params.id}`;
    const amount = ctx ? Number(ctx.total_amount).toFixed(2) : '';
    return {
      action: 'order_payment',
      entityType: 'order',
      entityId: Number(req.params.id),
      summary:
        req.body.action === 'refunded'
          ? `Order ${ref}: payment marked as refunded`
          : `Order ${ref}: payment received (${ctx?.payment_method || 'unknown'}) ${amount}`,
      details: { action: req.body.action, reference: req.body.reference || null },
    };
  },
};

const returnRule = {
  before: (req) => one('SELECT return_number FROM order_returns WHERE id = ?', [req.params.id]),
  describe: (req, body, ctx) => {
    const ref = ctx?.return_number || `#${req.params.id}`;
    const b = req.body;
    let summary = `Return ${ref} updated`;

    if (b.action === 'approve') summary = `Return ${ref} approved`;
    else if (b.action === 'reject') summary = `Return ${ref} rejected: ${b.note}`;
    else if (b.action === 'receive') {
      const restock = (b.dispositions || []).filter((d) => d.disposition === 'restock').length;
      const discard = (b.dispositions || []).length - restock;
      summary = `Return ${ref} received (${restock} item line(s) restocked, ${discard} discarded)`;
    } else if (b.action === 'complete') {
      summary =
        b.resolution === 'refund'
          ? `Return ${ref} completed: refunded ${Number(b.amount || 0).toFixed(2)}`
          : `Return ${ref} completed: replacement`;
    }

    return {
      action: 'return_update',
      entityType: 'return',
      entityId: Number(req.params.id),
      summary,
      details: { action: b.action },
    };
  },
};

const reviewRule = {
  before: (req) =>
    one(
      'SELECT r.rating, p.product_name FROM product_reviews r JOIN products p ON p.id = r.product_id WHERE r.id = ?',
      [req.params.id]
    ),
  describe: (req, body, ctx) => {
    const what = `review on "${ctx?.product_name || 'a product'}"`;
    if (req.method === 'DELETE') {
      return { action: 'review_delete', entityType: 'review', entityId: Number(req.params.id), summary: `Deleted a ${what}` };
    }
    return {
      action: 'review_update',
      entityType: 'review',
      entityId: Number(req.params.id),
      summary: `${req.body.status === 'hidden' ? 'Hid' : 'Showed'} a ${what}${req.body.note ? `: ${req.body.note}` : ''}`,
      details: { status: req.body.status },
    };
  },
};

// ---------- products and variants (mounted at /api/products, so req.path is relative) ----------
const productRule = {
  before: async (req) => {
    const productId = idFrom(req.path, /^\/(\d+)$/);
    const variantId = idFrom(req.path, /^\/variants\/(\d+)$/);
    if (productId && ['PUT', 'DELETE'].includes(req.method)) {
      return { product: await one('SELECT product_name FROM products WHERE id = ?', [productId]) };
    }
    if (variantId) {
      return {
        variant: await one(
          `SELECT v.sku, v.stock, p.product_name
           FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`,
          [variantId]
        ),
      };
    }
    const imageProductId = idFrom(req.path, /^\/(\d+)\/images/);
    if (imageProductId) {
      return { product: await one('SELECT product_name FROM products WHERE id = ?', [imageProductId]) };
    }
    return null;
  },
  describe: (req, body, ctx) => {
    const path = req.path;
    const productId = idFrom(path, /^\/(\d+)$/);
    const variantId = idFrom(path, /^\/variants\/(\d+)$/);
    const addVariantTo = idFrom(path, /^\/(\d+)\/variants$/);

    if (req.method === 'POST' && (path === '/' || path === '')) {
      return {
        action: 'product_create',
        entityType: 'product',
        entityId: body?.id ?? null,
        summary: `Created product "${req.body.name}"`,
        details: { price: req.body.price, variants: req.body.variants?.length || 0 },
      };
    }
    if (req.method === 'PUT' && productId) {
      return {
        action: 'product_update',
        entityType: 'product',
        entityId: productId,
        summary: `Updated product "${req.body.name || ctx?.product?.product_name}"`,
        details: { price: req.body.price, is_active: req.body.is_active },
      };
    }
    if (req.method === 'DELETE' && productId) {
      return {
        action: 'product_delete',
        entityType: 'product',
        entityId: productId,
        summary: `Deleted product "${ctx?.product?.product_name || `#${productId}`}"`,
      };
    }
    if (req.method === 'POST' && addVariantTo) {
      return {
        action: 'variant_add',
        entityType: 'variant',
        entityId: body?.id ?? null,
        summary: `Added variant ${req.body.sku} (${req.body.size} / ${req.body.color}) to product #${addVariantTo}`,
        details: { stock: req.body.stock },
      };
    }
    if (req.method === 'PUT' && variantId) {
      const old = ctx?.variant;
      const changed = old && Number(old.stock) !== Number(req.body.stock);
      return {
        action: 'variant_update',
        entityType: 'variant',
        entityId: variantId,
        summary: changed
          ? `Stock of ${old.sku} (${old.product_name}): ${old.stock} -> ${req.body.stock}`
          : `Updated variant ${old?.sku || `#${variantId}`}`,
        details: { stock_from: old?.stock ?? null, stock_to: req.body.stock },
      };
    }
    if (req.method === 'DELETE' && variantId) {
      return {
        action: 'variant_delete',
        entityType: 'variant',
        entityId: variantId,
        summary: `Deleted variant ${ctx?.variant?.sku || `#${variantId}`}`,
      };
    }
    const imageProductId = idFrom(path, /^\/(\d+)\/images/);
    if (imageProductId) {
      const name = ctx?.product?.product_name || `#${imageProductId}`;
      const base = { action: 'product_update', entityType: 'product', entityId: imageProductId };
      if (req.method === 'POST') return { ...base, summary: `Uploaded ${body?.added ?? ''} image(s) for "${name}"` };
      if (req.method === 'DELETE') return { ...base, summary: `Removed an image from "${name}"` };
      if (req.method === 'PUT') return { ...base, summary: `Changed the image order of "${name}"` };
    }
    return null;
  },
};

// ---------- staff accounts (mounted at /api/staff) ----------
const staffRule = {
  before: async (req) => {
    const id = idFrom(req.path, /^\/(\d+)/);
    return id ? one('SELECT first_name, last_name, email FROM users WHERE id = ?', [id]) : null;
  },
  describe: (req, body, ctx) => {
    const id = idFrom(req.path, /^\/(\d+)/);
    const who = ctx ? `${ctx.first_name} ${ctx.last_name}` : `#${id}`;

    if (req.method === 'POST' && (req.path === '/' || req.path === '')) {
      return {
        action: 'staff_create',
        entityType: 'staff',
        entityId: body?.id ?? null,
        summary: `Created ${req.body.role} account for ${req.body.email}`,
      };
    }
    if (req.method === 'PUT' && id) {
      return {
        action: 'staff_update',
        entityType: 'staff',
        entityId: id,
        summary: `Updated ${who}: role ${req.body.role}, ${req.body.is_active ? 'active' : 'inactive'}`,
        details: { role: req.body.role, is_active: req.body.is_active },
      };
    }
    if (req.method === 'PATCH' && id && req.path.endsWith('/password')) {
      return { action: 'staff_password_reset', entityType: 'staff', entityId: id, summary: `Reset password for ${who}` };
    }
    return null;
  },
};

// ---------- categories ----------
const categoryRule = {
  describe: (req, body) =>
    body?.existing
      ? null
      : {
          action: 'category_create',
          entityType: 'category',
          entityId: body?.id ?? null,
          summary: `Created category "${body?.name || req.body.name}"`,
        },
};

// ---------- logins ----------
const loginRule = {
  requireUser: false,
  describe: (req, body) =>
    body?.user?.id
      ? {
          userId: body.user.id,
          action: 'login',
          entityType: 'user',
          entityId: body.user.id,
          summary: `${body.user.firstName || ''} ${body.user.lastName || ''}`.trim() + ' logged in',
        }
      : null,
};

// Call this in index.js BEFORE the route mounts
export const registerAuditHooks = (app) => {
  app.post('/api/auth/login', audit(loginRule));
  app.patch('/api/orders/:id/status', verifyToken, audit(orderStatusRule));
  app.patch('/api/orders/:id/payment', verifyToken, audit(orderPaymentRule));
  app.patch('/api/returns/:id/status', verifyToken, audit(returnRule));
  app.patch('/api/reviews/:id', verifyToken, audit(reviewRule));
  app.delete('/api/reviews/:id', verifyToken, audit(reviewRule));
  app.use('/api/products', verifyToken, audit(productRule));
  app.use('/api/staff', verifyToken, audit(staffRule));
  app.post('/api/categories', verifyToken, audit(categoryRule));
};
