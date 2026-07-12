const express = require('express');

const { asyncHandler } = require('../lib/http');
const { validateRequest } = require('../lib/validate-request');
const { askQuestionBodySchema } = require('../lib/schemas');

function buildAskPayload(runtime, body) {
  const documentIds = Array.isArray(body.documentIds) && body.documentIds.length ? body.documentIds : (body.documentId ? [body.documentId] : []);

  return {
    question: body.question,
    documentId: documentIds.length === 1 ? documentIds[0] : null,
    documentIds,
    config: {
      chunkSize: body.chunkSize ?? runtime.config.defaultChunkSize,
      overlap: body.overlap ?? runtime.config.defaultChunkOverlap,
      topK: body.topK ?? runtime.config.defaultTopK,
      keywordBoost: body.keywordBoost ?? runtime.config.keywordBoost,
      confidenceThreshold: body.confidenceThreshold ?? runtime.config.confidenceThreshold,
      preferOllama: body.preferOllama ?? false
    }
  };
}

function createQaRouter(runtime, rateLimiters) {
  const router = express.Router();

  router.post('/ask', rateLimiters.answers, validateRequest({ body: askQuestionBodySchema }), asyncHandler(async (req, res) => {
    const payload = buildAskPayload(runtime, req.body);
    const result = await runtime.answerService.answerQuestion(payload);
    res.json(result);
  }));

  return router;
}

module.exports = { createQaRouter };