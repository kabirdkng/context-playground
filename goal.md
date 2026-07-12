# Context Playground - End-to-End Workflow and Agentic Flow

## 1) Product Outcome

Build a document-grounded AI app where users can:

1. Upload PDF or DOCX files
2. Ask questions against uploaded content
3. Get answers with citations
4. Experiment with retrieval parameters
5. Compare run quality, cost, and latency side by side

Primary success metric:

- At least 80 percent of answers cite relevant source chunks for benchmark questions.

Secondary success metrics:

- P95 answer latency under 8 seconds on local model setup.
- Zero required paid services to start development.

## 2) Constraints and Principles

1. Local-first and free-first architecture.
2. Cloud AI is optional fallback only.
3. Retrieval-grounded answers over generic chat behavior.
4. Simple baseline first, then agentic enhancements.
5. Every major feature ships with acceptance criteria.

## 3) Target Architecture

Current base stack stays in place:

- Frontend: Angular (existing)
- Backend: Express (existing)
- Initial storage: SQLite (local file) + local uploads folder
- Local AI runtime: Ollama

Optional later upgrades:

- PostgreSQL + pgvector
- MinIO or S3 compatible object storage
- Cloud AI provider fallback

Core services to implement in backend:

1. FileIngestionService
2. ChunkingService
3. EmbeddingService
4. RetrievalService
5. AnswerService
6. ExperimentService
7. AgentOrchestratorService

## 4) End-to-End Build Workflow

### Phase A - Platform Setup

Goal: make the codebase ready for AI features without breaking current app.

Tasks:

1. Add server module structure:
	- server/routes
	- server/services
	- server/lib
	- server/db
2. Add environment config loader with defaults.
3. Add request validation and centralized error handling.
4. Add structured logs with request id.

Definition of done:

- Existing status and CRUD endpoints still work.
- New module structure in place.

### Phase B - Ingestion Pipeline

Goal: upload and parse documents into clean text.

Tasks:

1. Add upload endpoint and local file storage.
2. Parse PDF with pdf-parse.
3. Parse DOCX with mammoth.
4. Normalize text and store document metadata.
5. Add upload list and document detail endpoints.

Definition of done:

- User uploads PDF or DOCX.
- System stores file metadata and extracted text.

### Phase C - Chunking and Indexing

Goal: turn extracted text into searchable chunks.

Tasks:

1. Implement sentence-aware chunking with overlap.
2. Persist chunk records with order and offsets.
3. Generate embeddings through Ollama embedding model.
4. Store vectors and indexing status.
5. Add async indexing queue with retry.

Definition of done:

- Document status transitions to indexed.
- Chunks and embeddings are queryable.

### Phase D - Retrieval and Answering

Goal: support reliable ask-question flow with citations.

Tasks:

1. Implement retrieval:
	- semantic similarity over embeddings
	- optional keyword boost
2. Build prompt template with guardrails.
3. Send question plus selected chunks to chat model.
4. Return answer with source chunk references.
5. Add confidence threshold fallback response.

Definition of done:

- Question returns grounded answer with citations.
- Low-confidence retrieval returns safe fallback.

### Phase E - Experiment Controls

Goal: make retrieval behavior tunable and observable.

Tasks:

1. Add configurable options:
	- chunk size
	- overlap
	- top-k
	- memory mode
2. Persist run configuration and output.
3. Add compare view for side-by-side runs.
4. Show latency and context size metrics.

Definition of done:

- User can compare two runs for same question.
- Config, answer, and sources are reproducible.

### Phase F - Agentic Runtime

Goal: evolve from single-call RAG to tool-using agent.

Tasks:

1. Add AgentOrchestrator loop:
	- plan
	- tool select
	- tool execute
	- evaluate
	- finalize
2. Add tools:
	- searchChunks
	- getChunkById
	- summarizeDocument
	- compareRunResults
3. Add loop limits:
	- max tool calls
	- timeout budget
	- context budget
4. Record tool traces for debugging.

Definition of done:

- Agent can perform multi-step retrieval before answering.
- Every answer includes trace and citation metadata.

### Phase G - Hardening and QA

Goal: ship stable and safe baseline.

Tasks:

1. Add API rate limiting and upload limits.
2. Add schema validation for all public APIs.
3. Add tests:
	- unit tests for chunking and ranking
	- integration tests for upload to answer flow
4. Add failure handling for model timeouts.

Definition of done:

- Core flows pass automated tests.
- Errors degrade gracefully.

## 5) Agentic Flow Specification

Single request runtime flow:

1. User submits question and retrieval settings.
2. Orchestrator creates task state.
3. Planner decides first action.
4. Tool call executes against retrieval or run data.
5. Evaluator checks grounding sufficiency.
6. If insufficient, loop to additional tool call.
7. If sufficient, synthesizer creates final answer.
8. Response returns answer, citations, confidence, tool trace.

Loop policies:

1. Max 4 tool calls per question.
2. Max 12 seconds total orchestration time.
3. Hard cap on prompt context size.

Fallback policies:

1. If model unavailable locally and cloud fallback disabled, return deterministic service error.
2. If retrieval confidence below threshold, return no-evidence response instead of hallucination.

## 6) API Workflow Contract

Required backend endpoints:

1. POST /api/files/upload
2. GET /api/files
3. GET /api/files/:id
4. POST /api/index/:documentId
5. POST /api/qa/ask
6. POST /api/experiments/run
7. GET /api/experiments/:runId
8. POST /api/agent/ask

Minimum response payload for answer endpoints:

1. answer
2. citations array
3. confidence score
4. metrics:
	- latencyMs
	- promptTokensEstimate
	- completionTokensEstimate
5. trace summary

## 7) Data Model Workflow

Core entities:

1. documents
2. chunks
3. embeddings
4. conversations
5. messages
6. runs
7. agent_traces

Essential workflow relations:

1. document has many chunks
2. chunk has one embedding
3. run belongs to one question execution
4. agent_trace belongs to one run

## 8) Cost-Control Plan

Stage 1 (free, local):

1. Ollama for embeddings and generation
2. SQLite for metadata and vectors
3. Local filesystem for uploads

Stage 2 (low cost optional):

1. Add cloud fallback with strict monthly request cap
2. Enable only on explicit config

Stage 3 (scale):

1. Move to PostgreSQL plus pgvector
2. Add object storage and background workers

Mandatory guardrails:

1. Limit top-k max value
2. Limit max chunk size
3. Cache repeated retrieval requests by question hash
4. Deduplicate chunks in context payload

## 9) Frontend Workflow

Required views:

1. Upload and document index status
2. Ask and answer with citations
3. Experiment controls panel
4. Compare run results
5. Agent trace viewer

Required UX states:

1. Loading
2. Indexed and ready
3. Retrieval failed
4. Model unavailable
5. No evidence

## 10) Delivery Plan by Week

Week 1:

1. Phase A and B complete
2. Upload and parsing demo working

Week 2:

1. Phase C and D complete
2. End-to-end upload to answer flow working

Week 3:

1. Phase E and F complete
2. Experiment and agentic flow working

Week 4:

1. Phase G complete
2. Test coverage and release baseline ready

## 11) Acceptance Criteria Checklist

Functional:

1. User can upload supported files and index them.
2. User can ask questions and get cited answers.
3. User can tune retrieval settings and compare runs.
4. Agent mode can call tools and show trace.

Quality:

1. Grounding score target reached on benchmark set.
2. Latency and timeout limits enforced.
3. Error handling covers model and retrieval failures.

Cost:

1. Full local mode works without paid API keys.
2. Cloud usage is opt-in and capped.

## 12) Execution Rule

Build in this strict order:

1. Upload
2. Parse
3. Chunk
4. Embed
5. Retrieve
6. Answer
7. Experiment
8. Agentic loop

If any step is unstable, do not continue to the next step until its tests pass.
