class AgentOrchestratorService {
  constructor(config, database, retrievalService, answerService) {
    this.config = config;
    this.database = database;
    this.retrievalService = retrievalService;
    this.answerService = answerService;
  }

  async ask({ question, documentId, documentIds = [], config = {} }) {
    const startedAt = Date.now();
    const toolTrace = [];
    const maxToolCalls = Math.min(Number(config.maxToolCalls || this.config.maxToolCalls), this.config.maxToolCalls);
    const baseConfig = {
      chunkSize: config.chunkSize || this.config.defaultChunkSize,
      overlap: config.overlap || this.config.defaultChunkOverlap,
      topK: config.topK || this.config.defaultTopK,
      keywordBoost: config.keywordBoost || this.config.keywordBoost,
      confidenceThreshold: config.confidenceThreshold || this.config.confidenceThreshold,
      preferOllama: Boolean(config.preferOllama)
    };

    const searchResult = await this.retrievalService.search(question, {
      ...baseConfig,
      documentId,
      documentIds
    });
    toolTrace.push(this.makeStep(0, 'searchChunks', { question, documentId, documentIds, topK: baseConfig.topK }, {
      confidence: searchResult.confidence,
      chunkIds: searchResult.chunks.map((chunk) => chunk.id)
    }));

    let gatheredChunks = [...searchResult.chunks];

    if (gatheredChunks[0] && gatheredChunks.length < maxToolCalls) {
      const leadChunk = this.database.getChunkById(gatheredChunks[0].id);
      toolTrace.push(this.makeStep(1, 'getChunkById', { chunkId: gatheredChunks[0].id }, {
        snippet: leadChunk.content.slice(0, 240)
      }));
    }

    if (documentId && toolTrace.length < maxToolCalls) {
      const document = this.database.getDocumentDetail(documentId);
      toolTrace.push(this.makeStep(toolTrace.length, 'summarizeDocument', { documentId }, {
        preview: document.preview,
        chunkCount: document.chunkCount
      }));
    }

    if (documentId && toolTrace.length < maxToolCalls) {
      const recentRuns = this.database.listRecentRuns(documentId, question);
      toolTrace.push(this.makeStep(toolTrace.length, 'compareRunResults', { documentId, question }, {
        runCount: recentRuns.length,
        confidences: recentRuns.map((run) => run.answer.confidence)
      }));
    }

    const answer = await this.answerService.generateAnswer(question, {
      ...searchResult,
      chunks: gatheredChunks
    }, baseConfig.preferOllama);

    const run = this.database.createRun({
      mode: 'agent',
      documentId,
      question,
      config: {
        ...baseConfig,
        documentIds,
        maxToolCalls
      },
      answer: {
        answer: answer.answer,
        citations: answer.citations,
        confidence: Number(answer.confidence.toFixed(4)),
        provider: answer.provider
      },
      metrics: {
        ...answer.metrics,
        latencyMs: Date.now() - startedAt
      },
      trace: {
        summary: 'plan->tool-select->tool-execute->evaluate->finalize',
        toolCalls: toolTrace.length,
        timeoutBudgetMs: this.config.orchestrationTimeoutMs
      }
    });
    this.database.saveAgentTrace(run.id, toolTrace);

    return {
      runId: run.id,
      answer: answer.answer,
      citations: answer.citations,
      confidence: Number(answer.confidence.toFixed(4)),
      metrics: {
        ...answer.metrics,
        latencyMs: Date.now() - startedAt
      },
      traceSummary: 'plan->tool-select->tool-execute->evaluate->finalize',
      toolTrace
    };
  }

  makeStep(stepIndex, toolName, input, output) {
    return {
      stepIndex,
      toolName,
      input,
      output
    };
  }
}

module.exports = { AgentOrchestratorService };