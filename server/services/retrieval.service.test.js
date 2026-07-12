const test = require('node:test');
const assert = require('node:assert/strict');

const { RetrievalService } = require('./retrieval.service');
const { buildHashedEmbedding } = require('../lib/hash-embedding');

function createChunk(id, content) {
  return {
    id,
    documentId: 'doc-1',
    chunkIndex: Number(id.split('-').pop()),
    content,
    startOffset: 0,
    endOffset: content.length,
    tokenCount: content.split(/\s+/).length,
    vector: buildHashedEmbedding(content)
  };
}

test('RetrievalService ranks the most relevant chunk first and honors topK cap', async () => {
  const chunks = [
    createChunk('chunk-1', 'Invoice total is 125 dollars and due on Friday.'),
    createChunk('chunk-2', 'Project roadmap covers agent traces and retrieval tuning.'),
    createChunk('chunk-3', 'Lunch menu includes soup and bread.')
  ];

  const service = new RetrievalService(
    { defaultTopK: 4, maxTopK: 2, keywordBoost: 0.35 },
    { getChunksWithEmbeddings: () => chunks },
    { embedText: async (text) => ({ provider: 'hash', vector: buildHashedEmbedding(text) }) }
  );

  const result = await service.search('When is the invoice due?', { topK: 8, keywordBoost: 0.35 });

  assert.equal(result.topK, 2);
  assert.equal(result.chunks.length, 2);
  assert.equal(result.chunks[0].id, 'chunk-1');
  assert.ok(result.chunks[0].score >= result.chunks[1].score);
  assert.equal(result.provider, 'hash');
  assert.ok(result.confidence > 0);
});

test('RetrievalService can scope results to a specific document id', async () => {
  const allChunks = [
    { ...createChunk('chunk-1', 'Grounded answers cite source chunks.'), documentId: 'doc-a' },
    { ...createChunk('chunk-2', 'Unrelated notes about gardening tools.'), documentId: 'doc-b' }
  ];

  const service = new RetrievalService(
    { defaultTopK: 4, maxTopK: 8, keywordBoost: 0.2 },
    {
      getChunksWithEmbeddings: (documentId) => allChunks.filter((chunk) => !documentId || chunk.documentId === documentId)
    },
    { embedText: async (text) => ({ provider: 'hash', vector: buildHashedEmbedding(text) }) }
  );

  const result = await service.search('What do grounded answers do?', { documentId: 'doc-a' });

  assert.equal(result.chunks.length, 1);
  assert.equal(result.chunks[0].documentId, 'doc-a');
});

test('RetrievalService boosts amount-bearing clauses for value questions', async () => {
  const chunks = [
    createChunk('chunk-1', 'The total sale consideration is ₹6,00,000 payable in two installments.'),
    createChunk('chunk-2', 'The buyer shall pay the applicable consideration value prevailing at the time of engagement.'),
    createChunk('chunk-3', 'The project includes video sessions and admin operations.')
  ];

  const service = new RetrievalService(
    { defaultTopK: 4, maxTopK: 8, keywordBoost: 0.35 },
    { getChunksWithEmbeddings: () => chunks },
    { embedText: async (text) => ({ provider: 'hash', vector: buildHashedEmbedding(text) }) }
  );

  const result = await service.search('What is the consideration value for the buyer?', {
    topK: 3,
    keywordBoost: 0.35
  });

  assert.equal(result.chunks[0].id, 'chunk-1');
});

test('AnswerService-style amount extraction should prefer the asked total over earlier amounts in the same sentence', async () => {
  const { AnswerService } = require('./answer.service');

  const service = new AnswerService(
    { confidenceThreshold: 0.28, answerProvider: 'extractive' },
    {},
    {},
    {},
    { get: () => '' },
    { warn: () => {} }
  );

  const answer = service.composeNaturalAnswer('What is the total development cost?', [
    'QA & Testing - 80,000 Project Management & Documentation - 60,000 Total Development Cost: ₹18,00,000 Estimated Monthly Operational Costs continue below.'
  ]);

  assert.match(answer, /total development cost as ₹18,00,000/i);
});