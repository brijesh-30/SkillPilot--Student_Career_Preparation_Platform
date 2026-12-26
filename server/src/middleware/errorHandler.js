/**
 * Wraps async Express route handlers so rejected promises forward to errorHandler.
 */
export function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error."
      : err.message || "Internal server error.";

  if (status >= 500) {
    console.error("[Server Error]", err);
  }

  res.status(status).json({ error: message });
}
