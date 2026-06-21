const sendError = (res, status, message, extra = {}) =>
  res.status(status).json({ message, ...extra });

const safe = (handler, message) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch {
    if (!res.headersSent) sendError(res, 500, message);
  }
};

const parsePositiveId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

module.exports = { sendError, safe, parsePositiveId };
