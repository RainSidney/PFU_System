import { logActivity } from '../services/activity.js';

// Records who did what, WITHOUT touching the controllers.
//   before(req)               optional: read the old values before the controller changes them
//   describe(req, body, ctx)  return { action, entityType, entityId, summary, details } (or null to skip)
//
// The log row is written just before the response is sent, so the history is already there
// when the browser asks for it. A logging failure never breaks the request.
export const audit =
  ({ before, describe, requireUser = true }) =>
  async (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

    let context = null;
    if (before) {
      try {
        context = await before(req);
      } catch (err) {
        console.error('[audit] before() failed:', err.message);
      }
    }

    const sendOriginal = res.json.bind(res);

    res.json = (payload) => {
      if (res.statusCode >= 400 || (requireUser && !req.user)) return sendOriginal(payload);

      Promise.resolve()
        .then(() => describe(req, payload, context))
        .then((entry) => {
          if (!entry) return;
          return logActivity({ userId: req.user?.id ?? entry.userId ?? null, ip: req.ip, ...entry });
        })
        .catch((err) => console.error('[audit] failed:', err.message))
        .finally(() => sendOriginal(payload));

      return res;
    };

    next();
  };
