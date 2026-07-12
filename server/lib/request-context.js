const { randomUUID } = require('crypto');

function createRequestContextMiddleware(logger, options = {}) {
  const shouldLogRequests = options.enabled !== false;

  return (req, res, next) => {
    req.requestId = randomUUID();
    req.log = logger.child({
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl
    });

    if (shouldLogRequests) {
      req.log.info('request.started');
      res.on('finish', () => {
        req.log.info('request.completed', { statusCode: res.statusCode });
      });
    }

    next();
  };
}

module.exports = { createRequestContextMiddleware };