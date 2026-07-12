# Context Playground

A local-first document-grounded AI playground built with Angular 17+, Express, SQLite, and optional Ollama-backed retrieval and answering.

## What It Does

- Upload PDF or DOCX files and persist extracted text locally.
- Index documents into sentence-aware chunks with overlap.
- Ask grounded questions against one or more selected documents.
- Compare retrieval variants and inspect agent traces.
- Unindex documents when you want to clear retrieval state without deleting the source file.
- Keep a legacy starter CRUD API available at `/api/data` for compatibility.

The app stores its working data in `.local/`, including the SQLite database and uploaded files.

## Project Layout

```
├── src/                # Angular frontend
│   ├── app/
│   │   ├── components/ # Dashboard and Document Lab UI
│   │   └── services/   # Frontend API client
│   ├── styles.scss     # Global styles
│   └── main.ts         # Angular bootstrap
├── server/             # Express API, services, prompts, and tests
├── angular.json        # Angular CLI configuration
├── package.json        # Dependencies and scripts
└── README.md           # Project documentation
```

## Requirements

- Node.js 18 or newer
- npm 9 or newer
- Optional: Ollama running locally at `http://127.0.0.1:11434`

## Setup

```bash
npm install
```

## Development

Start the frontend and backend together:

```bash
npm start
```

This runs the Angular app on http://localhost:4200 and the API server on http://localhost:3000.

Run only the backend:

```bash
npm run dev:server
```

Run only the Angular app:

```bash
ng serve
```

## Document Workflow

1. Open the Document Lab in the app.
2. Upload a PDF or DOCX file.
3. Index the document with the chunk size and overlap you want.
4. Select one or more indexed documents as the QA scope.
5. Ask a question, run a comparison, or launch agent mode to inspect tool traces.
6. Use unindex when you want to clear the retrieval state for a document.

The QA, comparison, and agent endpoints all accept `documentIds` arrays. A single `documentId` is still accepted for compatibility.

## API Endpoints

### Status

- `GET /api/status` - Server status
- `GET /health` - Health check

### Documents

- `POST /api/files/upload` - Upload a PDF or DOCX
- `GET /api/files` - List documents
- `GET /api/files/:id` - Get document details and chunks
- `POST /api/files/:id/index` - Index a document
- `DELETE /api/files/:id/index` - Remove a document from the index

### Grounded AI

- `POST /api/qa/ask` - Retrieval-grounded answer with citations
- `POST /api/experiments/run` - Run baseline and variant retrieval experiments
- `GET /api/experiments/:runId` - Fetch a stored experiment run
- `POST /api/agent/ask` - Run the agentic retrieval loop with trace metadata

### Legacy CRUD

- `GET /api/data`
- `GET /api/data/:id`
- `POST /api/data`
- `PUT /api/data/:id`
- `DELETE /api/data/:id`

## Rate Limits

All API routes use the shared `/api` limiter. Upload and answer-heavy routes also apply narrower per-route limits.

| Route | Limiters |
|---|---|
| `GET /api/status` | `api` |
| `GET /api/data*` | `api` |
| `POST /api/files/upload` | `api` + `uploads` |
| `GET /api/files*` | `api` |
| `POST /api/files/:id/index` | `api` + `answers` |
| `DELETE /api/files/:id/index` | `api` |
| `POST /api/qa/ask` | `api` + `answers` |
| `POST /api/experiments/run` | `api` + `answers` |
| `GET /api/experiments/:runId` | `api` |
| `POST /api/agent/ask` | `api` + `answers` |

Default limits:

- `api`: 120 requests per 60 seconds
- `uploads`: 12 requests per 60 seconds
- `answers`: 30 requests per 60 seconds

## Runtime Configuration

Create a `.env` file in the project root if you want to override defaults.

```bash
PORT=3000
ANGULAR_ORIGIN=http://localhost:4200
DB_PATH=.local/context-playground.db
LOG_LEVEL=info
EMBEDDING_PROVIDER=hash
ANSWER_PROVIDER=auto
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_EMBED_MODEL=nomic-embed-text
OLLAMA_CHAT_MODEL=llama3.1:8b
DEFAULT_CHUNK_SIZE=900
DEFAULT_CHUNK_OVERLAP=1
DEFAULT_TOP_K=4
MAX_TOP_K=8
CONFIDENCE_THRESHOLD=0.28
KEYWORD_BOOST=0.2
MAX_UPLOAD_BYTES=15728640
API_RATE_LIMIT_WINDOW_MS=60000
API_RATE_LIMIT_MAX=120
UPLOAD_RATE_LIMIT_MAX=12
ANSWER_RATE_LIMIT_MAX=30
MAX_TOOL_CALLS=4
ORCHESTRATION_TIMEOUT_MS=12000
```

Notes:

- `ANSWER_PROVIDER=auto` is the current default. The server will use Ollama when it is reachable and fall back to the local extractive path otherwise.
- `EMBEDDING_PROVIDER=hash` keeps the project fully local by default.
- `documentIds` can be sent to QA, experiments, and agent routes to ask across multiple documents.

## Testing

Run Angular unit tests:

```bash
npm test
```

Run the backend test suite:

```bash
npm run test:server
```

Run only the app-level integration tests:

```bash
npm run test:server:integration
```

Run the full local verification pass, which chains backend tests and the Angular production build:

```bash
npm run verify
```

The backend suite covers chunking, retrieval ranking, upload/index/ask happy paths, schema validation failures, oversized and invalid uploads, low-confidence responses, rate-limit exhaustion, unindexing, and multi-document QA behavior.

During backend tests, request logging is suppressed automatically when `NODE_ENV=test`.

## Production Build

```bash
npm run build
```

The Angular production build is written to `dist/context-playground/`.

## Troubleshooting

### Ollama Not Used

- Confirm Ollama is running locally.
- Check that the configured chat model exists in your Ollama install.
- Keep `ANSWER_PROVIDER=auto` unless you want to force a specific provider.

### Uploads Fail

- Ensure the file is PDF or DOCX.
- Check `MAX_UPLOAD_BYTES` if large documents are rejected.

### Port Conflicts

- Change `PORT` or stop the process already using the port.
- The frontend default is http://localhost:4200 and the backend default is http://localhost:3000.

### Reset Local State

- Delete the `.local/` directory if you want a clean slate.
- Re-run indexing after clearing the database.

## Technologies

- Angular 17
- Express
- SQLite with `better-sqlite3`
- Ollama integration for optional local embeddings and chat
- `multer`, `pdf-parse`, and `mammoth` for document ingestion
- `zod` for request validation
- `express-rate-limit` for route throttling

## License

See the `LICENSE` file for details.
