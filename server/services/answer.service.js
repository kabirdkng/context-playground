const axios = require('axios');

const { AppError } = require('../lib/errors');
const { estimateTokens, splitSentences, keywordOverlapScore } = require('../lib/text');

class AnswerService {
  constructor(config, database, retrievalService, embeddingService, promptRegistry, logger) {
    this.config = config;
    this.database = database;
    this.retrievalService = retrievalService;
    this.embeddingService = embeddingService;
    this.promptRegistry = promptRegistry;
    this.logger = logger;
    this.ollamaAvailability = {
      checkedAt: 0,
      available: false
    };
  }

  async answerQuestion(payload) {
    const startTime = Date.now();
    const retrieval = await this.retrievalService.search(payload.question, {
      ...payload.config,
      documentId: payload.documentId,
      documentIds: payload.documentIds
    });

    if (!retrieval.chunks.length) {
      return this.persistRun(payload, startTime, {
        answer: 'No evidence was found in the indexed chunks for that question.',
        citations: [],
        confidence: 0,
        metrics: this.createMetrics(startTime, payload.question, ''),
        traceSummary: 'retrieval-empty',
        provider: 'none'
      }, retrieval, 'qa');
    }

    const threshold = Number(payload.config.confidenceThreshold ?? this.config.confidenceThreshold);
    if (retrieval.confidence < threshold) {
      return this.persistRun(payload, startTime, {
        answer: 'I could not find strong enough evidence in the indexed content to answer safely.',
        citations: retrieval.chunks.slice(0, 2).map(this.toCitation),
        confidence: retrieval.confidence,
        metrics: this.createMetrics(startTime, payload.question, ''),
        traceSummary: 'retrieval-below-threshold',
        provider: 'fallback'
      }, retrieval, 'qa');
    }

    const generated = await this.generateAnswer(payload.question, retrieval, payload.config.preferOllama);
    return this.persistRun(payload, startTime, generated, retrieval, 'qa');
  }

  async generateAnswer(question, retrieval, preferOllama) {
    if (await this.shouldUseOllama(preferOllama)) {
      try {
        const answer = await this.generateWithOllama(question, retrieval.chunks);
        return {
          answer,
          citations: retrieval.chunks.slice(0, 3).map(this.toCitation),
          confidence: retrieval.confidence,
          metrics: this.createMetrics(Date.now(), question, answer),
          traceSummary: 'retrieval->ollama-answer',
          provider: 'ollama'
        };
      } catch (error) {
        this.logger.warn('ollama.answer.fallback', { message: error.message });
      }
    }

    const evidence = this.selectEvidenceSentences(question, retrieval.chunks.slice(0, 4));
    const answer = evidence.length
      ? this.composeNaturalAnswer(question, evidence)
      : retrieval.chunks[0].content.slice(0, 280);

    return {
      answer,
      citations: retrieval.chunks.slice(0, 3).map(this.toCitation),
      confidence: retrieval.confidence,
      metrics: this.createMetrics(Date.now(), question, answer),
      traceSummary: 'retrieval->extractive-answer',
      provider: 'extractive'
    };
  }

  selectEvidenceSentences(question, chunks) {
    const asksForValue = /(amount|consideration|cost|fee|price|pricing|total|value)/i.test(question);
    const candidates = chunks.flatMap((chunk) => (
      splitSentences(chunk.content).map((sentence) => ({
        sentence,
        score: this.scoreSentence(question, sentence),
        hasCurrency: /(?:₹|\$|€|£)|\b\d[\d,]*(?:\.\d+)?\b/.test(sentence),
        hasTotalConsideration: /(total\s+sale\s+consideration|total\s+consideration)/i.test(sentence)
      }))
    ));

    const uniqueCandidates = candidates.filter((candidate, index, entries) => (
      entries.findIndex((entry) => entry.sentence === candidate.sentence) === index
    ));

    uniqueCandidates.sort((left, right) => right.score - left.score);

    if (asksForValue) {
      const amountSentence = uniqueCandidates.find((candidate) => candidate.hasCurrency && candidate.hasTotalConsideration)
        || uniqueCandidates.find((candidate) => candidate.hasCurrency);

      if (amountSentence) {
        return [amountSentence.sentence];
      }
    }

    return uniqueCandidates.slice(0, 2).map((candidate) => candidate.sentence);
  }

  composeNaturalAnswer(question, evidence) {
    const [primaryEvidence, supportingEvidence] = evidence;
    const normalizedPrimary = this.normalizeEvidence(primaryEvidence);
    const normalizedSupporting = supportingEvidence ? this.normalizeEvidence(supportingEvidence) : '';

    if (this.isValueQuestion(question)) {
      const questionLabel = this.extractQuestionValueLabel(question);
      const amount = this.extractAmountForQuestion(question, normalizedPrimary)
        || this.extractAmountForQuestion(question, normalizedSupporting)
        || this.extractAmount(normalizedPrimary)
        || this.extractAmount(normalizedSupporting);
      const label = questionLabel
        || this.extractValueLabel(normalizedPrimary)
        || this.extractValueLabel(normalizedSupporting);
      const parts = [];

      if (label && amount) {
        parts.push(`The document lists the ${label} as ${amount}.`);
      } else if (amount) {
        parts.push(`The document states the amount as ${amount}.`);
      }

      if (normalizedSupporting && normalizedSupporting !== normalizedPrimary) {
        parts.push(`Supporting detail: ${this.toSentence(normalizedSupporting)}`);
      }

      if (parts.length) {
        return parts.join(' ');
      }
    }

    if (/^when\b/i.test(question)) {
      return `According to the document, ${this.lowercaseFirst(this.toSentence(normalizedPrimary))}`;
    }

    if (/^who\b/i.test(question)) {
      return `The document identifies ${this.lowercaseFirst(this.toSentence(normalizedPrimary))}`;
    }

    if (/^(is|does|do|can|will|has|have)\b/i.test(question)) {
      return `Yes, the document states that ${this.lowercaseFirst(this.toSentence(normalizedPrimary))}`;
    }

    const answerParts = [`Based on the indexed document, ${this.lowercaseFirst(this.toSentence(normalizedPrimary))}`];
    if (normalizedSupporting && normalizedSupporting !== normalizedPrimary) {
      answerParts.push(`Related detail: ${this.toSentence(normalizedSupporting)}`);
    }
    return answerParts.join(' ');
  }

  scoreSentence(question, sentence) {
    let score = keywordOverlapScore(question, sentence);

    if (/(amount|consideration|cost|fee|price|pricing|total|value)/i.test(question)) {
      if (/(total\s+sale\s+consideration|total\s+consideration)/i.test(sentence)) {
        score += 1.2;
      }

      if (/(?:₹|\$|€|£)|\b\d[\d,]*(?:\.\d+)?\b/.test(sentence)) {
        score += 0.7;
      }
    }

    return score;
  }

  isValueQuestion(question) {
    return /(amount|consideration|cost|fee|price|pricing|total|value)/i.test(question);
  }

  normalizeEvidence(sentence) {
    return sentence
      .replace(/\s+/g, ' ')
      .replace(/^\d+(?:\.\d+)?\s+/, '')
      .replace(/[|:]+/g, ' ')
      .trim();
  }

  extractAmount(sentence) {
    if (!sentence) {
      return '';
    }

    const match = sentence.match(/((?:₹|\$|€|£)\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\b)/);
    return match ? match[1].replace(/\s+/g, ' ').trim() : '';
  }

  extractAmountForQuestion(question, sentence) {
    if (!question || !sentence) {
      return '';
    }

    const label = this.extractQuestionValueLabel(question);
    if (!label) {
      return '';
    }

    const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const afterLabelPattern = new RegExp(`${escapedLabel}[^\d₹$€£]{0,24}((?:₹|\\$|€|£)?\\s?\\d[\\d,]*(?:\\.\\d+)?)`, 'i');
    const afterLabelMatch = sentence.match(afterLabelPattern);

    if (afterLabelMatch) {
      return afterLabelMatch[1].replace(/\s+/g, ' ').trim();
    }

    return '';
  }

  extractQuestionValueLabel(question) {
    const lowerQuestion = question.toLowerCase();

    if (lowerQuestion.includes('total development cost')) {
      return 'total development cost';
    }

    if (lowerQuestion.includes('total sale consideration')) {
      return 'total sale consideration';
    }

    if (lowerQuestion.includes('total consideration')) {
      return 'total consideration';
    }

    if (lowerQuestion.includes('consideration value')) {
      return 'consideration value';
    }

    if (lowerQuestion.includes('consideration')) {
      return 'consideration';
    }

    if (lowerQuestion.includes('cost')) {
      return 'cost';
    }

    if (lowerQuestion.includes('price')) {
      return 'price';
    }

    if (lowerQuestion.includes('fee')) {
      return 'fee';
    }

    if (lowerQuestion.includes('value')) {
      return 'value';
    }

    return '';
  }

  extractValueLabel(sentence) {
    if (!sentence) {
      return '';
    }

    const considerationMatch = sentence.match(/(total\s+sale\s+consideration|total\s+consideration|consideration(?:\s+value)?)/i);
    if (considerationMatch) {
      return considerationMatch[1].toLowerCase();
    }

    const amountMatch = sentence.match(/(purchase\s+price|price|fee|cost|value)/i);
    return amountMatch ? amountMatch[1].toLowerCase() : '';
  }

  toSentence(text) {
    if (!text) {
      return '';
    }

    const trimmed = text.trim().replace(/[;,:]\s*$/, '');
    return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  }

  lowercaseFirst(text) {
    if (!text) {
      return '';
    }

    return text.charAt(0).toLowerCase() + text.slice(1);
  }

  async generateWithOllama(question, chunks) {
    const system = this.promptRegistry.get('grounded-answer');
    const context = chunks.map((chunk) => `[chunk:${chunk.id}] ${chunk.content}`).join('\n\n');
    const response = await axios.post(`${this.config.ollamaBaseUrl}/api/chat`, {
      model: this.config.ollamaChatModel,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `Question: ${question}\n\nContext:\n${context}` }
      ],
      stream: false
    }, { timeout: 10000 });

    const answer = response.data?.message?.content?.trim();
    if (!answer) {
      throw AppError.serviceUnavailable('Ollama did not return an answer');
    }

    return answer;
  }

  async shouldUseOllama(preferOllama) {
    const wantsOllama = this.config.answerProvider === 'ollama'
      || this.config.answerProvider === 'auto'
      || preferOllama;

    if (!wantsOllama) {
      return false;
    }

    return this.checkOllamaAvailability();
  }

  async checkOllamaAvailability() {
    const now = Date.now();
    if (now - this.ollamaAvailability.checkedAt < 30000) {
      return this.ollamaAvailability.available;
    }

    try {
      await axios.get(`${this.config.ollamaBaseUrl}/api/tags`, { timeout: 1200 });
      this.ollamaAvailability = { checkedAt: now, available: true };
      return true;
    } catch (error) {
      this.ollamaAvailability = { checkedAt: now, available: false };
      this.logger.warn('ollama.health.unavailable', { message: error.message });
      return false;
    }
  }

  createMetrics(startTime, question, answer) {
    return {
      latencyMs: Date.now() - startTime,
      promptTokensEstimate: estimateTokens(question),
      completionTokensEstimate: estimateTokens(answer)
    };
  }

  persistRun(payload, startTime, generated, retrieval, mode) {
    const metrics = generated.metrics.latencyMs ? generated.metrics : this.createMetrics(startTime, payload.question, generated.answer);
    const run = this.database.createRun({
      mode,
      documentId: payload.documentId,
      question: payload.question,
      config: payload.config,
      answer: {
        answer: generated.answer,
        citations: generated.citations,
        confidence: Number(generated.confidence.toFixed(4)),
        provider: generated.provider
      },
      metrics,
      trace: {
        summary: generated.traceSummary,
        retrieval: {
          confidence: retrieval.confidence,
          topK: retrieval.topK,
          provider: retrieval.provider
        }
      }
    });

    return {
      runId: run.id,
      answer: generated.answer,
      citations: generated.citations,
      confidence: Number(generated.confidence.toFixed(4)),
      metrics,
      traceSummary: generated.traceSummary,
      provider: generated.provider
    };
  }

  toCitation(chunk) {
    return {
      chunkId: chunk.id,
      documentId: chunk.documentId,
      chunkIndex: chunk.chunkIndex,
      startOffset: chunk.startOffset,
      endOffset: chunk.endOffset,
      snippet: chunk.content.slice(0, 240)
    };
  }
}

module.exports = { AnswerService };