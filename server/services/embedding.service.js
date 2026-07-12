const axios = require('axios');

const { buildHashedEmbedding } = require('../lib/hash-embedding');

class EmbeddingService {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
  }

  async embedText(text, preferOllama = false) {
    if (this.shouldUseOllama(preferOllama)) {
      try {
        const response = await axios.post(`${this.config.ollamaBaseUrl}/api/embed`, {
          model: this.config.ollamaEmbeddingModel,
          input: text
        }, { timeout: 8000 });

        const vector = response.data?.embeddings?.[0];
        if (Array.isArray(vector)) {
          return {
            provider: 'ollama',
            model: this.config.ollamaEmbeddingModel,
            vector
          };
        }
      } catch (error) {
        this.logger.warn('ollama.embed.fallback', { message: error.message });
      }
    }

    return {
      provider: 'hash',
      model: 'local-hash-128',
      vector: buildHashedEmbedding(text)
    };
  }

  shouldUseOllama(preferOllama) {
    return this.config.embeddingProvider === 'ollama' || preferOllama;
  }
}

module.exports = { EmbeddingService };