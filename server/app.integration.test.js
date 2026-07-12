const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const request = require('supertest');

const { createApp } = require('./app');

function createEnvSnapshot(keys) {
  return keys.reduce((snapshot, key) => {
    snapshot[key] = process.env[key];
    return snapshot;
  }, {});
}

function restoreEnv(snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function removeFileIfPresent(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

function createIntegrationHarness(overrides = {}) {
  const envKeys = [
    'DB_PATH',
    'API_RATE_LIMIT_MAX',
    'API_RATE_LIMIT_WINDOW_MS',
    'UPLOAD_RATE_LIMIT_MAX',
    'ANSWER_RATE_LIMIT_MAX',
    'ANSWER_PROVIDER',
    'EMBEDDING_PROVIDER',
    'MAX_UPLOAD_BYTES',
    'NODE_ENV'
  ];
  const snapshot = createEnvSnapshot(envKeys);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'context-playground-int-'));
  const dbPath = path.join(tempDir, 'context-playground.test.db');
  const uploadedPaths = [];

  process.env.DB_PATH = dbPath;
  process.env.API_RATE_LIMIT_WINDOW_MS = overrides.apiRateLimitWindowMs || '60000';
  process.env.API_RATE_LIMIT_MAX = overrides.apiRateLimitMax || '1000';
  process.env.UPLOAD_RATE_LIMIT_MAX = overrides.uploadRateLimitMax || '1000';
  process.env.ANSWER_RATE_LIMIT_MAX = overrides.answerRateLimitMax || '1000';
  process.env.ANSWER_PROVIDER = overrides.answerProvider || 'extractive';
  process.env.EMBEDDING_PROVIDER = overrides.embeddingProvider || 'hash';
  process.env.MAX_UPLOAD_BYTES = overrides.maxUploadBytes || '15728640';
  process.env.NODE_ENV = 'test';

  const { app, runtime } = createApp();
  runtime.fileIngestionService.extractText = overrides.extractText || (async () => [
    'Invoice total is 125 dollars.',
    'The invoice is due on Friday.',
    'Alice is the account owner.'
  ].join(' '));

  return {
    client: request(app),
    runtime,
    trackUpload(documentId) {
      const storedFilePath = runtime.database.getDocumentRow(documentId).storage_path;
      uploadedPaths.push(storedFilePath);
      return storedFilePath;
    },
    cleanup() {
      runtime.database.db.close();
      for (const uploadedPath of uploadedPaths) {
        removeFileIfPresent(uploadedPath);
      }
      removeFileIfPresent(dbPath);
      removeFileIfPresent(`${dbPath}-wal`);
      removeFileIfPresent(`${dbPath}-shm`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      restoreEnv(snapshot);
    }
  };
}

async function uploadAndIndexDocument(client, runtime, options = {}) {
  const uploadResponse = await client
    .post('/api/files/upload')
    .attach('file', Buffer.from(options.fileBuffer || 'fake pdf bytes'), {
      filename: options.filename || 'invoice.pdf',
      contentType: options.contentType || 'application/pdf'
    });

  return uploadResponse;
}

test('upload -> index -> ask integration flow returns grounded answer and citations', async () => {
  const harness = createIntegrationHarness();

  try {
    const uploadResponse = await uploadAndIndexDocument(harness.client, harness.runtime);

    assert.equal(uploadResponse.status, 201);
    assert.equal(uploadResponse.body.status, 'parsed');
    assert.equal(uploadResponse.body.originalName, 'invoice.pdf');

    const documentId = uploadResponse.body.id;
    harness.trackUpload(documentId);

    const indexResponse = await harness.client
      .post(`/api/files/${documentId}/index`)
      .send({ chunkSize: 300, overlap: 1 });

    assert.equal(indexResponse.status, 200);
    assert.equal(indexResponse.body.status, 'indexed');
    assert.ok(indexResponse.body.chunkCount >= 1);

    const askResponse = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'When is the invoice due?',
        documentId,
        topK: 3,
        confidenceThreshold: 0
      });

    assert.equal(askResponse.status, 200);
    assert.match(askResponse.body.answer, /due on Friday/i);
    assert.ok(Array.isArray(askResponse.body.citations));
    assert.ok(askResponse.body.citations.length >= 1);
    assert.equal(askResponse.body.citations[0].documentId, documentId);
    assert.equal(askResponse.body.provider, 'extractive');
  } finally {
    harness.cleanup();
  }
});

test('upload rejects unsupported file types', async () => {
  const harness = createIntegrationHarness();

  try {
    const response = await harness.client
      .post('/api/files/upload')
      .attach('file', Buffer.from('plain text bytes'), {
        filename: 'notes.txt',
        contentType: 'text/plain'
      });

    assert.equal(response.status, 400);
    assert.match(response.body.message, /Only PDF and DOCX uploads are supported/i);
  } finally {
    harness.cleanup();
  }
});

test('upload rejects oversized files', async () => {
  const harness = createIntegrationHarness({
    maxUploadBytes: '10'
  });

  try {
    const response = await harness.client
      .post('/api/files/upload')
      .attach('file', Buffer.from('this buffer is definitely larger than ten bytes'), {
        filename: 'invoice.pdf',
        contentType: 'application/pdf'
      });

    assert.equal(response.status, 400);
    assert.match(response.body.message, /File too large/i);
  } finally {
    harness.cleanup();
  }
});

test('ask returns safe fallback when retrieval confidence stays below threshold', async () => {
  const harness = createIntegrationHarness({
    extractText: async () => [
      'The operations runbook covers kitchen maintenance.',
      'Cleaning supplies are stored in the second cabinet.',
      'No invoice dates are listed in this document.'
    ].join(' ')
  });

  try {
    const uploadResponse = await uploadAndIndexDocument(harness.client, harness.runtime, {
      filename: 'runbook.pdf'
    });
    assert.equal(uploadResponse.status, 201);

    const documentId = uploadResponse.body.id;
    harness.trackUpload(documentId);

    const indexResponse = await harness.client
      .post(`/api/files/${documentId}/index`)
      .send({ chunkSize: 300, overlap: 1 });
    assert.equal(indexResponse.status, 200);

    const askResponse = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'When is the invoice due?',
        documentId,
        topK: 3,
        confidenceThreshold: 0.95
      });

    assert.equal(askResponse.status, 200);
    assert.match(askResponse.body.answer, /could not find strong enough evidence/i);
    assert.equal(askResponse.body.provider, 'fallback');
    assert.ok(askResponse.body.citations.length >= 1);
  } finally {
    harness.cleanup();
  }
});

test('qa route returns 429 after answer rate-limit exhaustion', async () => {
  const harness = createIntegrationHarness({
    answerRateLimitMax: '1',
    apiRateLimitMax: '1000'
  });

  try {
    const firstResponse = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'What evidence is available?',
        confidenceThreshold: 0
      });

    assert.equal(firstResponse.status, 200);

    const secondResponse = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'What evidence is available?',
        confidenceThreshold: 0
      });

    assert.equal(secondResponse.status, 429);
    assert.equal(secondResponse.body.error, 'RateLimitError');
    assert.match(secondResponse.body.message, /Question rate limit exceeded/i);
  } finally {
    harness.cleanup();
  }
});

test('index route returns 400 for invalid schema payloads', async () => {
  const harness = createIntegrationHarness();

  try {
    const uploadResponse = await uploadAndIndexDocument(harness.client, harness.runtime);
    assert.equal(uploadResponse.status, 201);

    const documentId = uploadResponse.body.id;
    harness.trackUpload(documentId);

    const response = await harness.client
      .post(`/api/files/${documentId}/index`)
      .send({ chunkSize: 120, overlap: 1 });

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'AppError');
    assert.match(response.body.message, /Request validation failed/i);
    assert.equal(response.body.details[0].path[0], 'chunkSize');
  } finally {
    harness.cleanup();
  }
});

test('delete index clears chunks and returns document to parsed state', async () => {
  const harness = createIntegrationHarness();

  try {
    const uploadResponse = await uploadAndIndexDocument(harness.client, harness.runtime);
    assert.equal(uploadResponse.status, 201);

    const documentId = uploadResponse.body.id;
    harness.trackUpload(documentId);

    const indexResponse = await harness.client
      .post(`/api/files/${documentId}/index`)
      .send({ chunkSize: 300, overlap: 1 });

    assert.equal(indexResponse.status, 200);
    assert.equal(indexResponse.body.status, 'indexed');
    assert.ok(indexResponse.body.chunkCount >= 1);

    const unindexResponse = await harness.client
      .delete(`/api/files/${documentId}/index`);

    assert.equal(unindexResponse.status, 200);
    assert.equal(unindexResponse.body.status, 'parsed');
    assert.equal(unindexResponse.body.chunkCount, 0);
    assert.equal(unindexResponse.body.indexedAt, null);
    assert.equal(unindexResponse.body.chunks.length, 0);
  } finally {
    harness.cleanup();
  }
});

test('qa can search across multiple selected documents', async () => {
  const harness = createIntegrationHarness();

  try {
    harness.runtime.fileIngestionService.extractText = async () => 'The onboarding guide covers welcome emails and profile setup.';
    const firstUpload = await uploadAndIndexDocument(harness.client, harness.runtime, {
      filename: 'guide.pdf'
    });
    assert.equal(firstUpload.status, 201);
    const firstDocumentId = firstUpload.body.id;
    harness.trackUpload(firstDocumentId);

    let indexResponse = await harness.client
      .post(`/api/files/${firstDocumentId}/index`)
      .send({ chunkSize: 300, overlap: 1 });
    assert.equal(indexResponse.status, 200);

    harness.runtime.fileIngestionService.extractText = async () => 'The total development cost is ₹18,00,000 and includes deployment setup.';
    const secondUpload = await uploadAndIndexDocument(harness.client, harness.runtime, {
      filename: 'proposal.pdf'
    });
    assert.equal(secondUpload.status, 201);
    const secondDocumentId = secondUpload.body.id;
    harness.trackUpload(secondDocumentId);

    indexResponse = await harness.client
      .post(`/api/files/${secondDocumentId}/index`)
      .send({ chunkSize: 300, overlap: 1 });
    assert.equal(indexResponse.status, 200);

    const askResponse = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'What is the total development cost?',
        documentIds: [firstDocumentId, secondDocumentId],
        confidenceThreshold: 0
      });

    assert.equal(askResponse.status, 200);
    assert.match(askResponse.body.answer, /18,00,000/i);
    assert.ok(askResponse.body.citations.some((citation) => citation.documentId === secondDocumentId));
  } finally {
    harness.cleanup();
  }
});

test('qa route returns 400 for invalid schema payloads', async () => {
  const harness = createIntegrationHarness();

  try {
    const response = await harness.client
      .post('/api/qa/ask')
      .send({
        question: 'hi',
        topK: 99
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'AppError');
    assert.match(response.body.message, /Request validation failed/i);
    const paths = response.body.details.map((detail) => detail.path[0]);
    assert.ok(paths.includes('question'));
    assert.ok(paths.includes('topK'));
  } finally {
    harness.cleanup();
  }
});

test('agent route returns 400 for invalid schema payloads', async () => {
  const harness = createIntegrationHarness();

  try {
    const response = await harness.client
      .post('/api/agent/ask')
      .send({
        question: 'hi',
        config: {
          maxToolCalls: 9,
          topK: 0
        }
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'AppError');
    assert.match(response.body.message, /Request validation failed/i);
    const paths = response.body.details.map((detail) => detail.path.join('.'));
    assert.ok(paths.includes('question'));
    assert.ok(paths.includes('config.maxToolCalls'));
    assert.ok(paths.includes('config.topK'));
  } finally {
    harness.cleanup();
  }
});

test('experiments route returns 400 for invalid schema payloads', async () => {
  const harness = createIntegrationHarness();

  try {
    const response = await harness.client
      .post('/api/experiments/run')
      .send({
        question: 'hi',
        variants: [
          {
            topK: 20
          },
          {
            chunkSize: 200
          },
          {
            label: 'extra-variant'
          }
        ]
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'AppError');
    assert.match(response.body.message, /Request validation failed/i);
    const paths = response.body.details.map((detail) => detail.path.join('.'));
    assert.ok(paths.includes('question'));
    assert.ok(paths.includes('variants.0.topK'));
    assert.ok(paths.includes('variants.1.chunkSize'));
    assert.ok(paths.includes('variants'));
  } finally {
    harness.cleanup();
  }
});