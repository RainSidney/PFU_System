export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Sends the right response for an error: known HttpErrors keep their status,
// anything else is logged and returned as a generic 500.
export const sendError = (res, err, label = 'Request failed') => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, ...err.extra });
  }
  console.error(label, err);
  return res.status(500).json({ message: 'Server error' });
};
