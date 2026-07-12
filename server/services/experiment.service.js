class ExperimentService {
  constructor(config, database, answerService) {
    this.config = config;
    this.database = database;
    this.answerService = answerService;
  }

  async run({ question, documentId, documentIds = [], baseline, variants }) {
    const baseConfig = baseline || {
      chunkSize: this.config.defaultChunkSize,
      overlap: this.config.defaultChunkOverlap,
      topK: this.config.defaultTopK,
      keywordBoost: this.config.keywordBoost,
      confidenceThreshold: this.config.confidenceThreshold
    };

    const allVariants = [baseConfig, ...variants].slice(0, 3);
    const runs = [];

    for (const variant of allVariants) {
      const result = await this.answerService.answerQuestion({
        question,
        documentId,
        documentIds,
        config: variant
      });
      runs.push({
        label: variant.label || `topK=${variant.topK}, chunk=${variant.chunkSize}`,
        config: variant,
        result
      });
    }

    return {
      question,
      documentId,
      documentIds,
      runs,
      summary: runs.map((run) => ({
        label: run.label,
        confidence: run.result.confidence,
        latencyMs: run.result.metrics.latencyMs
      }))
    };
  }
}

module.exports = { ExperimentService };