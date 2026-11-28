import { db } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { cancelPendingOrder } from '../services/orders.service.js';

const run = async () => {
  try {
    const [rows] = await db.query(
      `SELECT id FROM orders
       WHERE status = 'pending' AND payment_status = 'unpaid'
         AND expires_at IS NOT NULL AND expires_at < NOW()
       LIMIT 50`
    );

    for (const row of rows) {
      try {
        await cancelPendingOrder({
          orderId: row.id,
          reason: 'Payment not received in time',
          expiredOnly: true,
        });
        console.log(`[expiry] cancelled order id ${row.id}`);
      } catch (err) {
        if (!(err instanceof HttpError)) console.error('[expiry] failed for order', row.id, err.message);
      }
    }

    // Housekeeping: old used or expired tokens
    await db.query('DELETE FROM auth_tokens WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
  } catch (err) {
    console.error('[expiry] job failed:', err.message);
  }
};

// Runs once shortly after start, then every 15 minutes
export const startExpiryJob = () => {
  setTimeout(run, 30 * 1000);
  setInterval(run, 15 * 60 * 1000);
};
