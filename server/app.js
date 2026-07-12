const express = require('express');
const cors = require('cors');

const { loadConfig } = require('./lib/config');
const { createLogger } = require('./lib/log');
const { AppError } = require('./lib/errors');
const { createRequestContextMiddleware } = require('./lib/request-context');
const { createRateLimiters } = require('./lib/rate-limit');
const { createRuntime } = require('./services/runtime-context');
const { createLegacyDataRouter } = require('./routes/legacy-data');
const { createStatusRouter } = require('./routes/status');
const { createFilesRouter } = require('./routes/files');
const { createQaRouter } = require('./routes/qa');
const { createExperimentsRouter } = require('./routes/experiments');
const { createAgentRouter } = require('./routes/agent');

function createApp() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const runtime = createRuntime({ config, logger });
  const rateLimiters = createRateLimiters(config);
  const shouldLogRequests = config.nodeEnv !== 'test';

  const app = express();

  app.use(cors({
    origin: config.angularOrigin,
    credentials: true
  }));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(createRequestContextMiddleware(logger, { enabled: shouldLogRequests }));
  app.use('/api', rateLimiters.api);

  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/status', createStatusRouter(runtime));
  app.use('/api/data', createLegacyDataRouter());
  app.use('/api/files', createFilesRouter(runtime, rateLimiters));
  app.use('/api/qa', createQaRouter(runtime, rateLimiters));
  app.use('/api/experiments', createExperimentsRouter(runtime, rateLimiters));
  app.use('/api/agent', createAgentRouter(runtime, rateLimiters));

  app.use((req, res, next) => {
    next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
  });

  app.use((error, req, res, next) => {
    const appError = AppError.from(error);
    const requestId = req.requestId;
    if (shouldLogRequests) {
      req.log.error('request.failed', {
        requestId,
        statusCode: appError.statusCode,
        message: appError.message,
        stack: config.nodeEnv === 'development' ? appError.stack : undefined
      });
    }

    res.status(appError.statusCode).json({
      error: appError.name,
      message: appError.message,
      requestId,
      details: appError.details
    });
  });

  return { app, config, logger, runtime };
}

module.exports = { createApp };