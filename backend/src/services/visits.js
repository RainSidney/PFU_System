import { db } from '../config/db.js';

// A row is written at most once per visitor within this window, so refreshes and
// quick page hops across the storefront do not inflate the numbers.
export const VISIT_WINDOW_MINUTES = 30;

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const ensureVisitsTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS site_visits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      visitor_id VARCHAR(64) NOT NULL,
      page_path VARCHAR(255) NOT NULL DEFAULT '/',
      user_agent VARCHAR(255) NULL,
      visited_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_site_visits_visited_at (visited_at),
      INDEX idx_site_visits_visitor_time (visitor_id, visited_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
};

// Returns true when a new visit row was actually written.
export const recordVisitRow = async ({ visitorId, path, userAgent }) => {
  const [recent] = await db.query(
    `SELECT id FROM site_visits
     WHERE visitor_id = ? AND visited_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)
     LIMIT 1`,
    [visitorId, VISIT_WINDOW_MINUTES]
  );
  if (recent.length > 0) return false;

  await db.query(
    'INSERT INTO site_visits (visitor_id, page_path, user_agent) VALUES (?, ?, ?)',
    [visitorId, path, userAgent]
  );
  return true;
};

// Public counters shown on the storefront home page.
export const getVisitSummary = async () => {
  const [allTimeResult, todayResult] = await Promise.all([
    db.query('SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_id) AS visitors FROM site_visits'),
    db.query(
      `SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_id) AS visitors
       FROM site_visits WHERE visited_at >= CURDATE()`
    ),
  ]);

  const allTime = allTimeResult[0][0] || {};
  const today = todayResult[0][0] || {};

  return {
    total_visits: Number(allTime.visits),
    unique_visitors: Number(allTime.visitors),
    today_visits: Number(today.visits),
    today_visitors: Number(today.visitors),
  };
};

// Admin report: totals plus a per-day series (empty days included, oldest first).
export const getVisitReport = async (days = 14) => {
  const span = Math.min(90, Math.max(7, Number(days) || 14));

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (span - 1));

  const weekAgo = new Date();
  weekAgo.setHours(0, 0, 0, 0);
  weekAgo.setDate(weekAgo.getDate() - 6);

  const [allTimeResult, todayResult, weekResult, rowsResult] = await Promise.all([
    db.query('SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_id) AS visitors FROM site_visits'),
    db.query(
      `SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_id) AS visitors
       FROM site_visits WHERE visited_at >= CURDATE()`
    ),
    db.query(
      `SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_id) AS visitors
       FROM site_visits WHERE visited_at >= ?`,
      [ymd(weekAgo)]
    ),
    db.query(
      `SELECT DATE_FORMAT(visited_at, '%Y-%m-%d') AS day,
              COUNT(*) AS visits,
              COUNT(DISTINCT visitor_id) AS visitors
       FROM site_visits
       WHERE visited_at >= ?
       GROUP BY day
       ORDER BY day`,
      [`${ymd(since)} 00:00:00`]
    ),
  ]);

  const allTime = allTimeResult[0][0] || {};
  const today = todayResult[0][0] || {};
  const week = weekResult[0][0] || {};
  const rows = rowsResult[0];

  const byDay = new Map(rows.map((r) => [r.day, r]));
  const points = [];

  for (let i = 0; i < span; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = ymd(d);
    const row = byDay.get(key);
    points.push({
      day: key,
      visits: Number(row?.visits || 0),
      visitors: Number(row?.visitors || 0),
    });
  }

  return {
    days: span,
    totals: {
      visits: Number(allTime.visits),
      visitors: Number(allTime.visitors),
      today_visits: Number(today.visits),
      today_visitors: Number(today.visitors),
      week_visits: Number(week.visits),
      week_visitors: Number(week.visitors),
    },
    points,
  };
};
