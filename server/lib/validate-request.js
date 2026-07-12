const { AppError } = require('./errors');

function validateRequest({ body, params, query } = {}) {
  return (req, res, next) => {
    try {
      if (body) {
        req.body = body.parse(req.body);
      }
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      next();
    } catch (error) {
      if (error && error.name === 'ZodError') {
        return next(AppError.badRequest('Request validation failed', error.issues));
      }
      next(error);
    }
  };
}

module.exports = { validateRequest };