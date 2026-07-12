const express = require('express');
const { validateRequest } = require('../lib/validate-request');

function createStatusRouter(runtime) {
  const router = express.Router();

  router.get('/', validateRequest({}), (req, res) => {
    const counts = runtime.database.getStatusCounts();
    res.json({
      status: 'Online',
      timestamp: new Date().toISOString(),
      message: 'Context Playground platform is ready',
      providers: {
        embeddings: runtime.config.embeddingProvider,
        answers: runtime.config.answerProvider,
        ollamaBaseUrl: runtime.config.ollamaBaseUrl
      },
      counts
    });
  });

  return router;
}

module.exports = { createStatusRouter };