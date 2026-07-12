const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

function createRateLimiter({ windowMs, limit, message, keyPrefix }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator(req) {
      const ip = req.ip || 'unknown';
      return `${keyPrefix}:${ipKeyGenerator(ip)}`;
    },
    handler(req, res) {
      res.status(429).json({
        error: 'RateLimitError',
        message,
        requestId: req.requestId
      });
    }
  });
}

function createRateLimiters(config) {
  return {
    api: createRateLimiter({
      windowMs: config.apiRateLimitWindowMs,
      limit: config.apiRateLimitMax,
      message: 'Too many API requests. Please retry shortly.',
      keyPrefix: 'api'
    }),
    uploads: createRateLimiter({
      windowMs: config.apiRateLimitWindowMs,
      limit: config.uploadRateLimitMax,
      message: 'Upload rate limit exceeded. Slow down and retry.',
      keyPrefix: 'upload'
    }),
    answers: createRateLimiter({
      windowMs: config.apiRateLimitWindowMs,
      limit: config.answerRateLimitMax,
      message: 'Question rate limit exceeded. Slow down and retry.',
      keyPrefix: 'answer'
    })
  };
}

module.exports = { createRateLimiters };