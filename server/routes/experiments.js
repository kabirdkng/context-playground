const express = require('express');

const { asyncHandler } = require('../lib/http');
const { validateRequest } = require('../lib/validate-request');
const { experimentsRunBodySchema, runIdParamSchema } = require('../lib/schemas');

function createExperimentsRouter(runtime, rateLimiters) {
  const router = express.Router();

  router.post('/run', rateLimiters.answers, validateRequest({ body: experimentsRunBodySchema }), asyncHandler(async (req, res) => {
    const question = req.body.question;
    const documentIds = Array.isArray(req.body.documentIds) && req.body.documentIds.length
      ? req.body.documentIds
      : (req.body.documentId ? [req.body.documentId] : []);
    const result = await runtime.experimentService.run({
      question,
      documentId: documentIds.length === 1 ? documentIds[0] : null,
      documentIds,
      variants: Array.isArray(req.body.variants) ? req.body.variants : [],
      baseline: req.body.baseline || null
    });
    res.json(result);
  }));

  router.get('/:runId', validateRequest({ params: runIdParamSchema }), asyncHandler(async (req, res) => {
    res.json(runtime.database.getRun(req.params.runId));
  }));

  return router;
}

module.exports = { createExperimentsRouter };