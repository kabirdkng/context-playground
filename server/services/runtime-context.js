const { PromptRegistry } = require('../lib/prompt-registry');
const { DatabaseService } = require('./database.service');
const { ChunkingService } = require('./chunking.service');
const { EmbeddingService } = require('./embedding.service');
const { RetrievalService } = require('./retrieval.service');
const { AnswerService } = require('./answer.service');
const { ExperimentService } = require('./experiment.service');
const { AgentOrchestratorService } = require('./agent-orchestrator.service');
const { FileIngestionService } = require('./file-ingestion.service');

function createRuntime({ config, logger }) {
  const promptRegistry = new PromptRegistry(config.promptDir);
  const database = new DatabaseService(config, logger);
  const chunkingService = new ChunkingService(config);
  const embeddingService = new EmbeddingService(config, logger);
  const retrievalService = new RetrievalService(config, database, embeddingService);
  const answerService = new AnswerService(config, database, retrievalService, embeddingService, promptRegistry, logger);
  const experimentService = new ExperimentService(config, database, answerService);
  const agentOrchestratorService = new AgentOrchestratorService(config, database, retrievalService, answerService);
  const fileIngestionService = new FileIngestionService(config, logger, database, chunkingService, embeddingService);

  return {
    config,
    logger,
    promptRegistry,
    database,
    chunkingService,
    embeddingService,
    retrievalService,
    answerService,
    experimentService,
    agentOrchestratorService,
    fileIngestionService
  };
}

module.exports = { createRuntime };