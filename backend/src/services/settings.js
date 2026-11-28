import { db } from '../config/db.js';

// Returns every setting as { key: value }. Pass a transaction connection if you have one.
export const getSettings = async (conn = db) => {
  const [rows] = await conn.query('SELECT setting_key, setting_value FROM store_settings');
  return Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
};

// Only the settings the public storefront is allowed to see
export const publicSettings = (s) => ({
  store_name: s.store_name || 'PFU Clothing Line',
  support_email: s.support_email || '',
  support_phone: s.support_phone || '',
  shipping_fee: Number(s.shipping_fee) || 0,
  free_shipping_threshold: Number(s.free_shipping_threshold) || 0,
  payment_methods: (s.payment_methods || 'cod').split(',').map((m) => m.trim()).filter(Boolean),
});
