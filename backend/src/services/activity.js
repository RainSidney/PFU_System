import { db } from '../config/db.js';

export const logActivity = async (
  { userId = null, action, entityType, entityId = null, summary, details = null, ip = null },
  conn = db
) => {
  await conn.query(
    `INSERT INTO activity_log (user_id, action, entity_type, entity_id, summary, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, action, entityType, entityId, String(summary).slice(0, 255), details ? JSON.stringify(details) : null, ip]
  );
};
