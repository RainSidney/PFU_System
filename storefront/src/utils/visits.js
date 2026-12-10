import api from '../api/client';

const VISITOR_KEY = 'pfu_visitor_id';
const LAST_VISIT_KEY = 'pfu_last_visit_at';

// Keep in sync with VISIT_WINDOW_MINUTES on the API (30 minutes).
const VISIT_WINDOW_MS = 30 * 60 * 1000;

let inFlight = null;

const randomId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

// Stable anonymous id for this browser, so repeat visits count as one visitor.
export const getVisitorId = () => {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const created = randomId();
    localStorage.setItem(VISITOR_KEY, created);
    return created;
  } catch {
    return randomId();
  }
};

// Records at most one visit per 30 minutes per browser (the API enforces the same rule).
export const recordVisit = (path = '/') => {
  if (inFlight) return inFlight;

  try {
    const last = Number(localStorage.getItem(LAST_VISIT_KEY) || 0);
    if (last && Date.now() - last < VISIT_WINDOW_MS) return Promise.resolve(null);
  } catch {
    // localStorage unavailable: still let the visit through
  }

  inFlight = api
    .post('/store/visits', { visitor_id: getVisitorId(), path })
    .then((res) => {
      try {
        localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
      } catch {
        // ignore storage failures
      }
      return res.data;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
};
