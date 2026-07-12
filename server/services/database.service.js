const fs = require('fs');
const Database = require('better-sqlite3');
const { randomUUID } = require('crypto');

const { AppError } = require('../lib/errors');

class DatabaseService {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    fs.mkdirSync(require('path').dirname(config.dbPath), { recursive: true });
    this.db = new Database(config.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initialize();
  }

  initialize() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        storage_path TEXT NOT NULL,
        extracted_text TEXT NOT NULL,
        normalized_text TEXT NOT NULL,
        status TEXT NOT NULL,
        chunk_count INTEGER DEFAULT 0,
        parsed_at TEXT,
        indexed_at TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chunks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        start_offset INTEGER NOT NULL,
        end_offset INTEGER NOT NULL,
        content TEXT NOT NULL,
        token_count INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(document_id) REFERENCES documents(id)
      );

      CREATE TABLE IF NOT EXISTS embeddings (
        chunk_id TEXT PRIMARY KEY,
        vector_json TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(chunk_id) REFERENCES chunks(id)
      );

      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL,
        document_id TEXT,
        question TEXT NOT NULL,
        config_json TEXT NOT NULL,
        answer_json TEXT NOT NULL,
        metrics_json TEXT NOT NULL,
        trace_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS agent_traces (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        tool_name TEXT NOT NULL,
        input_json TEXT NOT NULL,
        output_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(run_id) REFERENCES runs(id)
      );
    `);
  }

  now() {
    return new Date().toISOString();
  }

  getStatusCounts() {
    const documentCount = this.db.prepare('SELECT COUNT(*) AS total FROM documents').get().total;
    const indexedCount = this.db.prepare("SELECT COUNT(*) AS total FROM documents WHERE status = 'indexed'").get().total;
    const runCount = this.db.prepare('SELECT COUNT(*) AS total FROM runs').get().total;
    return { documentCount, indexedCount, runCount };
  }

  createDocument(input) {
    const timestamp = this.now();
    const document = {
      id: randomUUID(),
      original_name: input.originalName,
      mime_type: input.mimeType,
      size: input.size,
      storage_path: input.storagePath,
      extracted_text: input.extractedText,
      normalized_text: input.normalizedText,
      status: input.status || 'parsed',
      chunk_count: 0,
      parsed_at: timestamp,
      indexed_at: null,
      error_message: null,
      created_at: timestamp,
      updated_at: timestamp
    };

    this.db.prepare(`
      INSERT INTO documents (
        id, original_name, mime_type, size, storage_path,
        extracted_text, normalized_text, status, chunk_count,
        parsed_at, indexed_at, error_message, created_at, updated_at
      ) VALUES (
        @id, @original_name, @mime_type, @size, @storage_path,
        @extracted_text, @normalized_text, @status, @chunk_count,
        @parsed_at, @indexed_at, @error_message, @created_at, @updated_at
      )
    `).run(document);

    return this.getDocumentDetail(document.id);
  }

  updateDocumentStatus(documentId, status, patch = {}) {
    const existing = this.getDocumentRow(documentId);
    const updated = {
      ...existing,
      status,
      chunk_count: patch.chunkCount !== undefined ? patch.chunkCount : existing.chunk_count,
      indexed_at: patch.indexedAt !== undefined ? patch.indexedAt : existing.indexed_at,
      error_message: patch.errorMessage !== undefined ? patch.errorMessage : existing.error_message,
      updated_at: this.now()
    };

    this.db.prepare(`
      UPDATE documents
      SET status = @status,
          chunk_count = @chunk_count,
          indexed_at = @indexed_at,
          error_message = @error_message,
          updated_at = @updated_at
      WHERE id = @id
    `).run(updated);
  }

  listDocuments() {
    return this.db.prepare(`
      SELECT id, original_name AS originalName, mime_type AS mimeType, size,
             status, chunk_count AS chunkCount, parsed_at AS parsedAt,
             indexed_at AS indexedAt, created_at AS createdAt, updated_at AS updatedAt,
             error_message AS errorMessage
      FROM documents
      ORDER BY created_at DESC
    `).all();
  }

  getDocumentRow(documentId) {
    const row = this.db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
    if (!row) {
      throw AppError.notFound('Document not found');
    }
    return row;
  }

  getDocumentDetail(documentId) {
    const row = this.getDocumentRow(documentId);
    const chunks = this.db.prepare(`
      SELECT id, document_id AS documentId, chunk_index AS chunkIndex,
             start_offset AS startOffset, end_offset AS endOffset,
             content, token_count AS tokenCount, created_at AS createdAt
      FROM chunks WHERE document_id = ? ORDER BY chunk_index ASC
    `).all(documentId);

    const recentRuns = this.db.prepare(`
      SELECT id, mode, question, created_at AS createdAt,
             json_extract(metrics_json, '$.latencyMs') AS latencyMs,
             json_extract(answer_json, '$.confidence') AS confidence
      FROM runs WHERE document_id = ? ORDER BY created_at DESC LIMIT 5
    `).all(documentId);

    return {
      id: row.id,
      originalName: row.original_name,
      mimeType: row.mime_type,
      size: row.size,
      status: row.status,
      chunkCount: row.chunk_count,
      parsedAt: row.parsed_at,
      indexedAt: row.indexed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      errorMessage: row.error_message,
      preview: row.normalized_text.slice(0, 1200),
      normalizedTextLength: row.normalized_text.length,
      chunks,
      recentRuns
    };
  }

  replaceChunksAndEmbeddings(documentId, chunks) {
    const timestamp = this.now();
    const transaction = this.db.transaction((entries) => {
      this.db.prepare('DELETE FROM embeddings WHERE chunk_id IN (SELECT id FROM chunks WHERE document_id = ?)').run(documentId);
      this.db.prepare('DELETE FROM chunks WHERE document_id = ?').run(documentId);

      const insertChunk = this.db.prepare(`
        INSERT INTO chunks (
          id, document_id, chunk_index, start_offset, end_offset, content, token_count, created_at
        ) VALUES (
          @id, @document_id, @chunk_index, @start_offset, @end_offset, @content, @token_count, @created_at
        )
      `);
      const insertEmbedding = this.db.prepare(`
        INSERT INTO embeddings (chunk_id, vector_json, provider, model, created_at)
        VALUES (@chunk_id, @vector_json, @provider, @model, @created_at)
      `);

      for (const chunk of entries) {
        insertChunk.run({
          id: chunk.id,
          document_id: documentId,
          chunk_index: chunk.chunkIndex,
          start_offset: chunk.startOffset,
          end_offset: chunk.endOffset,
          content: chunk.content,
          token_count: chunk.tokenCount,
          created_at: timestamp
        });
        insertEmbedding.run({
          chunk_id: chunk.id,
          vector_json: JSON.stringify(chunk.embedding.vector),
          provider: chunk.embedding.provider,
          model: chunk.embedding.model,
          created_at: timestamp
        });
      }
    });

    transaction(chunks);
    this.updateDocumentStatus(documentId, 'indexed', {
      chunkCount: chunks.length,
      indexedAt: timestamp,
      errorMessage: null
    });
  }

  clearDocumentIndex(documentId) {
    this.getDocumentRow(documentId);

    const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM embeddings WHERE chunk_id IN (SELECT id FROM chunks WHERE document_id = ?)').run(documentId);
      this.db.prepare('DELETE FROM chunks WHERE document_id = ?').run(documentId);
    });

    transaction();
    this.updateDocumentStatus(documentId, 'parsed', {
      chunkCount: 0,
      indexedAt: null,
      errorMessage: null
    });

    return this.getDocumentDetail(documentId);
  }

  getChunksWithEmbeddings(documentScope = null) {
    const documentIds = Array.isArray(documentScope)
      ? documentScope.filter(Boolean)
      : (documentScope ? [documentScope] : []);
    const hasScope = documentIds.length > 0;
    const placeholders = hasScope ? documentIds.map(() => '?').join(', ') : '';
    const sql = `
      SELECT c.id, c.document_id AS documentId, c.chunk_index AS chunkIndex,
             c.start_offset AS startOffset, c.end_offset AS endOffset,
             c.content, c.token_count AS tokenCount,
             e.vector_json AS vectorJson, e.provider, e.model
      FROM chunks c
      JOIN embeddings e ON e.chunk_id = c.id
      ${hasScope ? `WHERE c.document_id IN (${placeholders})` : ''}
      ORDER BY c.chunk_index ASC
    `;
    const rows = hasScope ? this.db.prepare(sql).all(...documentIds) : this.db.prepare(sql).all();
    return rows.map((row) => ({
      ...row,
      vector: JSON.parse(row.vectorJson)
    }));
  }

  getChunkById(chunkId) {
    const row = this.db.prepare(`
      SELECT id, document_id AS documentId, chunk_index AS chunkIndex,
             start_offset AS startOffset, end_offset AS endOffset,
             content, token_count AS tokenCount
      FROM chunks WHERE id = ?
    `).get(chunkId);
    if (!row) {
      throw AppError.notFound('Chunk not found');
    }
    return row;
  }

  createRun(input) {
    const id = randomUUID();
    const createdAt = this.now();
    this.db.prepare(`
      INSERT INTO runs (id, mode, document_id, question, config_json, answer_json, metrics_json, trace_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.mode,
      input.documentId,
      input.question,
      JSON.stringify(input.config),
      JSON.stringify(input.answer),
      JSON.stringify(input.metrics),
      JSON.stringify(input.trace),
      createdAt
    );

    return this.getRun(id);
  }

  saveAgentTrace(runId, steps) {
    const insert = this.db.prepare(`
      INSERT INTO agent_traces (id, run_id, step_index, tool_name, input_json, output_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const timestamp = this.now();
    const transaction = this.db.transaction((entries) => {
      for (const step of entries) {
        insert.run(randomUUID(), runId, step.stepIndex, step.toolName, JSON.stringify(step.input), JSON.stringify(step.output), timestamp);
      }
    });
    transaction(steps);
  }

  getRun(runId) {
    const row = this.db.prepare('SELECT * FROM runs WHERE id = ?').get(runId);
    if (!row) {
      throw AppError.notFound('Run not found');
    }

    const traceSteps = this.db.prepare(`
      SELECT step_index AS stepIndex, tool_name AS toolName, input_json AS inputJson, output_json AS outputJson, created_at AS createdAt
      FROM agent_traces WHERE run_id = ? ORDER BY step_index ASC
    `).all(runId).map((entry) => ({
      stepIndex: entry.stepIndex,
      toolName: entry.toolName,
      input: JSON.parse(entry.inputJson),
      output: JSON.parse(entry.outputJson),
      createdAt: entry.createdAt
    }));

    return {
      id: row.id,
      mode: row.mode,
      documentId: row.document_id,
      question: row.question,
      config: JSON.parse(row.config_json),
      answer: JSON.parse(row.answer_json),
      metrics: JSON.parse(row.metrics_json),
      trace: JSON.parse(row.trace_json),
      toolTrace: traceSteps,
      createdAt: row.created_at
    };
  }

  listRecentRuns(documentId, question, limit = 5) {
    if (!documentId) {
      return [];
    }

    return this.db.prepare(`
      SELECT id, mode, created_at AS createdAt, answer_json AS answerJson, metrics_json AS metricsJson
      FROM runs
      WHERE document_id IS ? AND question = ?
      ORDER BY created_at DESC
      LIMIT ?
    `).all(documentId, question, limit).map((row) => ({
      id: row.id,
      mode: row.mode,
      createdAt: row.createdAt,
      answer: JSON.parse(row.answerJson),
      metrics: JSON.parse(row.metricsJson)
    }));
  }
}

module.exports = { DatabaseService };