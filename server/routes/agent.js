const express = require('express');

const { asyncHandler } = require('../lib/http');
const { validateRequest } = require('../lib/validate-request');
const { agentAskBodySchema } = require('../lib/schemas');

function createAgentRouter(runtime, rateLimiters) {
  const router = express.Router();

  router.post('/ask', rateLimiters.answers, validateRequest({ body: agentAskBodySchema }), asyncHandler(async (req, res) => {
    const documentIds = Array.isArray(req.body.documentIds) && req.body.documentIds.length
      ? req.body.documentIds
      : (req.body.documentId ? [req.body.documentId] : []);

    const result = await runtime.agentOrchestratorService.ask({
      question: req.body.question,
      documentId: documentIds.length === 1 ? documentIds[0] : null,
      documentIds,
      config: req.body.config || {}
    });
    res.json(result);
  }));

  return router;
}

module.exports = { createAgentRouter };