const test = require('node:test');
const assert = require('node:assert/strict');

const { ChunkingService } = require('./chunking.service');

test('ChunkingService creates sentence-aware overlapping chunks with stable offsets', () => {
  const service = new ChunkingService({
    defaultChunkSize: 60,
    defaultChunkOverlap: 1
  });

  const text = 'Alpha systems keep context grounded. Beta retrieval improves citations. Gamma experiments compare latency. Delta traces explain the loop.';
  const chunks = service.createChunks(text, { chunkSize: 60, overlap: 1 });

  assert.equal(chunks.length, 4);
  assert.equal(chunks[0].content, 'Alpha systems keep context grounded.');
  assert.equal(chunks[1].content, 'Beta retrieval improves citations.');
  assert.equal(chunks[2].content, 'Gamma experiments compare latency.');
  assert.equal(chunks[3].content, 'Delta traces explain the loop.');
  assert.equal(chunks[0].startOffset, text.indexOf(chunks[0].content));
  assert.equal(chunks[1].startOffset, text.indexOf(chunks[1].content, chunks[0].startOffset));
  assert.ok(chunks[1].startOffset > chunks[0].startOffset);
  assert.ok(chunks[2].startOffset > chunks[1].startOffset);
  assert.ok(chunks.every((chunk, index) => chunk.chunkIndex === index));
});

test('ChunkingService returns an empty list for blank input', () => {
  const service = new ChunkingService({
    defaultChunkSize: 60,
    defaultChunkOverlap: 1
  });

  assert.deepEqual(service.createChunks('   '), []);
});