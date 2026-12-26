export function errorHandler(err, _req, res, _next) {
  const status = err.status || (err.name === 'ZodError' ? 400 : 500);
  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }
  if (status >= 500) {
    console.error('[Error]', err);
  }
  return res.status(status).json({
    error: err.message || 'Internal server error',
  });
}
