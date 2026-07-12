const fs = require('fs');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const { AppError } = require('../lib/errors');
const { normalizeText } = require('../lib/text');

class FileIngestionService {
  constructor(config, logger, database, chunkingService, embeddingService) {
    this.config = config;
    this.logger = logger;
    this.database = database;
    this.chunkingService = chunkingService;
    this.embeddingService = embeddingService;
  }

  async ingestUpload(file) {
    const extractedText = await this.extractText(file);
    const normalizedText = normalizeText(extractedText);

    if (!normalizedText) {
      throw AppError.badRequest('The uploaded file did not contain extractable text');
    }

    return this.database.createDocument({
      originalName: file.originalname,
      mimeType: file.mimetype || 'application/octet-stream',
      size: file.size,
      storagePath: file.path,
      extractedText,
      normalizedText,
      status: 'parsed'
    });
  }

  async extractText(file) {
    const lowerName = file.originalname.toLowerCase();
    if (lowerName.endsWith('.pdf')) {
      const buffer = fs.readFileSync(file.path);
      const parsed = await pdfParse(buffer);
      return parsed.text || '';
    }

    if (lowerName.endsWith('.docx')) {
      const result = await mammoth.extractRawText({ path: file.path });
      return result.value || '';
    }

    throw AppError.badRequest('Unsupported file type');
  }

  async indexDocument(documentId, options = {}) {
    const document = this.database.getDocumentRow(documentId);
    this.database.updateDocumentStatus(documentId, 'indexing', { errorMessage: null });

    try {
      const chunks = this.chunkingService.createChunks(document.normalized_text, options);
      const enrichedChunks = [];
      for (const chunk of chunks) {
        const embedding = await this.embeddingService.embedText(chunk.content, false);
        enrichedChunks.push({
          ...chunk,
          embedding
        });
      }
      this.database.replaceChunksAndEmbeddings(documentId, enrichedChunks);
      return this.database.getDocumentDetail(documentId);
    } catch (error) {
      this.database.updateDocumentStatus(documentId, 'failed', { errorMessage: error.message });
      throw error;
    }
  }

  async unindexDocument(documentId) {
    return this.database.clearDocumentIndex(documentId);
  }
}

module.exports = { FileIngestionService };