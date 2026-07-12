const { randomUUID } = require('crypto');

const { splitSentences, estimateTokens } = require('../lib/text');

class ChunkingService {
  constructor(config) {
    this.config = config;
  }

  createChunks(text, options = {}) {
    const chunkSize = Number(options.chunkSize || this.config.defaultChunkSize);
    const overlap = Number(options.overlap || this.config.defaultChunkOverlap);
    const sentences = splitSentences(text);

    if (!sentences.length) {
      return [];
    }

    const chunks = [];
    let index = 0;
    let textCursor = 0;

    while (index < sentences.length) {
      let buffer = '';
      let end = index;

      while (end < sentences.length) {
        const nextBuffer = buffer ? `${buffer} ${sentences[end]}` : sentences[end];
        if (buffer && nextBuffer.length > chunkSize) {
          break;
        }
        buffer = nextBuffer;
        end += 1;
      }

      const startOffset = text.indexOf(buffer, textCursor);
      const safeStart = startOffset >= 0 ? startOffset : textCursor;
      const endOffset = safeStart + buffer.length;

      chunks.push({
        id: randomUUID(),
        chunkIndex: chunks.length,
        startOffset: safeStart,
        endOffset,
        content: buffer,
        tokenCount: estimateTokens(buffer)
      });

      textCursor = endOffset;
      if (end >= sentences.length) {
        break;
      }
      index = Math.max(end - overlap, index + 1);
    }

    return chunks;
  }
}

module.exports = { ChunkingService };