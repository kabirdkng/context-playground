const { createApp } = require('./app');

const { app, config, logger } = createApp();

const server = app.listen(config.port, () => {
  logger.info('server.started', {
    port: config.port,
    apiUrl: `http://localhost:${config.port}`,
    appUrl: config.angularOrigin
  });
});

process.on('SIGTERM', () => {
  logger.info('server.shutdown', { signal: 'SIGTERM' });
  server.close(() => process.exit(0));
});

process.on('SIGINT', () => {
  logger.info('server.shutdown', { signal: 'SIGINT' });
  server.close(() => process.exit(0));
});
