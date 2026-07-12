const { cosineSimilarity } = require('../lib/hash-embedding');
const { keywordOverlapScore } = require('../lib/text');

class RetrievalService {
  constructor(config, database, embeddingService) {
    this.config = config;
    this.database = database;
    this.embeddingService = embeddingService;
  }

  async search(question, options = {}) {
    const topK = Math.min(Number(options.topK || this.config.defaultTopK), this.config.maxTopK);
    const keywordBoost = Number(options.keywordBoost ?? this.config.keywordBoost);
    const queryEmbedding = await this.embeddingService.embedText(question, options.preferOllama);
    const documentScope = Array.isArray(options.documentIds) && options.documentIds.length
      ? options.documentIds
      : (options.documentId || null);
    const rows = this.database.getChunksWithEmbeddings(documentScope);
    const uniqueDocumentCount = new Set(rows.map((row) => row.documentId)).size || 1;
    const perDocumentCap = uniqueDocumentCount <= 1
      ? topK
      : Math.max(1, Math.ceil(topK / uniqueDocumentCount));

    const ranked = rows
      .map((row) => {
        const semanticScore = cosineSimilarity(queryEmbedding.vector, row.vector);
        const lexicalScore = keywordOverlapScore(question, row.content);
        const lengthPenalty = Math.min(Number(row.tokenCount || 0) / 1200, 0.18);
        const score = semanticScore + lexicalScore * keywordBoost - lengthPenalty;
        return {
          id: row.id,
          documentId: row.documentId,
          chunkIndex: row.chunkIndex,
          content: row.content,
          startOffset: row.startOffset,
          endOffset: row.endOffset,
          tokenCount: row.tokenCount,
          semanticScore,
          lexicalScore,
          score
        };
      })
      .sort((left, right) => right.score - left.score)
      .filter((chunk, index, chunks) => {
        const seenForDocument = chunks.slice(0, index).filter((candidate) => candidate.documentId === chunk.documentId).length;
        return seenForDocument < perDocumentCap;
      })
      .slice(0, topK);

    const confidence = ranked.length
      ? ranked.reduce((sum, chunk) => sum + chunk.score, 0) / ranked.length
      : 0;

    return {
      chunks: ranked,
      confidence,
      topK,
      provider: queryEmbedding.provider
    };
  }
}

module.exports = { RetrievalService };