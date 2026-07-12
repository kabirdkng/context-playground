const path = require('path');
const fs = require('fs');

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toFloat(value, fallback) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function loadConfig() {
  const rootDir = path.resolve(__dirname, '..', '..');
  const storageDir = path.join(rootDir, '.local');
  const uploadDir = path.join(storageDir, 'uploads');
  const promptDir = path.join(rootDir, 'server', 'prompts');

  ensureDir(storageDir);
  ensureDir(uploadDir);

  return {
    rootDir,
    nodeEnv: process.env.NODE_ENV || 'development',
    port: toInt(process.env.PORT, 3000),
    angularOrigin: process.env.ANGULAR_ORIGIN || 'http://localhost:4200',
    dbPath: process.env.DB_PATH || path.join(storageDir, 'context-playground.db'),
    uploadDir,
    promptDir,
    logLevel: process.env.LOG_LEVEL || 'info',
    embeddingProvider: process.env.EMBEDDING_PROVIDER || 'hash',
    answerProvider: process.env.ANSWER_PROVIDER || 'auto',
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    ollamaEmbeddingModel: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
    ollamaChatModel: process.env.OLLAMA_CHAT_MODEL || 'llama3.1:8b',
    defaultChunkSize: toInt(process.env.DEFAULT_CHUNK_SIZE, 900),
    defaultChunkOverlap: toInt(process.env.DEFAULT_CHUNK_OVERLAP, 1),
    defaultTopK: toInt(process.env.DEFAULT_TOP_K, 4),
    maxTopK: toInt(process.env.MAX_TOP_K, 8),
    maxToolCalls: toInt(process.env.MAX_TOOL_CALLS, 4),
    orchestrationTimeoutMs: toInt(process.env.ORCHESTRATION_TIMEOUT_MS, 12000),
    confidenceThreshold: toFloat(process.env.CONFIDENCE_THRESHOLD, 0.28),
    keywordBoost: toFloat(process.env.KEYWORD_BOOST, 0.2),
    maxUploadBytes: toInt(process.env.MAX_UPLOAD_BYTES, 15 * 1024 * 1024),
    apiRateLimitWindowMs: toInt(process.env.API_RATE_LIMIT_WINDOW_MS, 60 * 1000),
    apiRateLimitMax: toInt(process.env.API_RATE_LIMIT_MAX, 120),
    uploadRateLimitMax: toInt(process.env.UPLOAD_RATE_LIMIT_MAX, 12),
    answerRateLimitMax: toInt(process.env.ANSWER_RATE_LIMIT_MAX, 30)
  };
}

module.exports = { loadConfig };