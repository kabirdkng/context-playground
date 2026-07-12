const express = require('express');
const path = require('path');
const multer = require('multer');

const { asyncHandler } = require('../lib/http');
const { AppError } = require('../lib/errors');
const { validateRequest } = require('../lib/validate-request');
const { documentIdParamSchema, indexDocumentBodySchema } = require('../lib/schemas');

function createFilesRouter(runtime, rateLimiters) {
  const router = express.Router();

  const storage = multer.diskStorage({
    destination: runtime.config.uploadDir,
    filename(req, file, callback) {
      const extension = path.extname(file.originalname);
      const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;
      callback(null, safeName);
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: runtime.config.maxUploadBytes },
    fileFilter(req, file, callback) {
      const lowerName = file.originalname.toLowerCase();
      const supported = lowerName.endsWith('.pdf') || lowerName.endsWith('.docx');
      callback(supported ? null : AppError.badRequest('Only PDF and DOCX uploads are supported'), supported);
    }
  });

  router.post('/upload', rateLimiters.uploads, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) {
      throw AppError.badRequest('A file upload is required');
    }

    const document = await runtime.fileIngestionService.ingestUpload(req.file);
    res.status(201).json(document);
  }));

  router.get('/', asyncHandler(async (req, res) => {
    res.json(runtime.database.listDocuments());
  }));

  router.get('/:id', validateRequest({ params: documentIdParamSchema }), asyncHandler(async (req, res) => {
    res.json(runtime.database.getDocumentDetail(req.params.id));
  }));

  router.post('/:id/index', rateLimiters.answers, validateRequest({ params: documentIdParamSchema, body: indexDocumentBodySchema }), asyncHandler(async (req, res) => {
    const options = {
      chunkSize: req.body.chunkSize,
      overlap: req.body.overlap
    };
    const indexed = await runtime.fileIngestionService.indexDocument(req.params.id, options);
    res.json(indexed);
  }));

  router.delete('/:id/index', validateRequest({ params: documentIdParamSchema }), asyncHandler(async (req, res) => {
    const document = await runtime.fileIngestionService.unindexDocument(req.params.id);
    res.json(document);
  }));

  return router;
}

module.exports = { createFilesRouter };