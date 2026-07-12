# Context Playground

A local-first document-grounded AI playground built with Angular 17+, Express, and SQLite-backed retrieval state.

## Project Structure

```
├── src/                           # Angular frontend source
│   ├── app/
│   │   ├── components/           # Angular components
│   │   │   ├── dashboard/        # Dashboard component
│   │   │   └── data-list/        # Data management component
│   │   ├── services/             # Angular services
│   │   │   └── api.service.ts   # API communication service
│   │   ├── app.component.*       # Root component
│   │   ├── app.module.ts         # App module
│   │   └── app-routing.module.ts # Routing configuration
│   ├── styles.scss              # Global styles
│   └── main.ts                   # Angular bootstrap file
├── server/
│   ├── routes/                   # API routes for files, QA, experiments, and agent mode
│   ├── services/                 # Ingestion, chunking, retrieval, answering, orchestration
│   ├── lib/                      # Config, logging, validation, prompt loading
│   ├── prompts/                  # Backend system prompts
│   └── index.js                  # Express server entrypoint
├── angular.json                  # Angular CLI configuration
├── tsconfig.json                 # TypeScript configuration
├── package.json                  # Dependencies & scripts
└── README.md                     # This file
```

## Features

- PDF and DOCX upload with extracted-text persistence
- Sentence-aware chunking with overlap controls
- Local SQLite state for documents, chunks, embeddings, runs, and agent traces
- Deterministic local hash embeddings and extractive answers by default
- Optional Ollama-powered embeddings and answer generation through environment config
- Experiment comparison view for retrieval tuning
- Agent mode with tool trace metadata
- Legacy starter CRUD endpoints preserved at `/api/data`

## Installation

### Prerequisites

- Node.js (v18 or higher)
- npm (v9 or higher)

### Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Install Angular CLI globally (optional):**
   ```bash
   npm install -g @angular/cli
   ```

## Development

### Start Both Frontend & Backend

Run the development server with both Angular frontend and Express backend:

```bash
npm start
```

This command runs:
- Angular dev server: http://localhost:4200
- Express API server: http://localhost:3000

### AI Workflow

1. Open the `Document Lab` route in the app.
2. Upload a PDF or DOCX file.
3. Index the document with your chosen chunk settings.
4. Ask a grounded question or compare retrieval variants.
5. Run agent mode to inspect the tool trace.

### Start Only Backend

```bash
npm run dev:server
```

Server will run on http://localhost:3000

### Start Only Frontend

```bash
ng serve
```

Frontend will run on http://localhost:4200

## API Endpoints

### Status & Health

- **GET** `/api/status` - Get server status
- **GET** `/health` - Health check endpoint

### Document Workflow

- **POST** `/api/files/upload` - Upload PDF or DOCX
- **GET** `/api/files` - List uploaded documents
- **GET** `/api/files/:id` - Get document detail and chunks
- **POST** `/api/files/:id/index` - Chunk and embed a document

### Grounded QA

- **POST** `/api/qa/ask` - Retrieval-grounded answer with citations
- **POST** `/api/experiments/run` - Run baseline plus variant experiments
- **GET** `/api/experiments/:runId` - Fetch a stored run
- **POST** `/api/agent/ask` - Run the agentic retrieval loop

### Legacy Starter CRUD

- **GET** `/api/data`
- **GET** `/api/data/:id`
- **POST** `/api/data`
- **PUT** `/api/data/:id`
- **DELETE** `/api/data/:id`

### Rate Limits By Route

All API routes inherit the shared `/api` limiter, and higher-risk routes also apply a narrower per-route limiter.

| Route | Purpose | Limiters Applied |
|---|---|---|
| `GET /api/status` | Platform status | `api` |
| `GET /api/data` | Legacy CRUD list | `api` |
| `GET /api/data/:id` | Legacy CRUD detail | `api` |
| `POST /api/data` | Legacy CRUD create | `api` |
| `PUT /api/data/:id` | Legacy CRUD update | `api` |
| `DELETE /api/data/:id` | Legacy CRUD delete | `api` |
| `POST /api/files/upload` | File upload | `api` + `uploads` |
| `GET /api/files` | Document list | `api` |
| `GET /api/files/:id` | Document detail | `api` |
| `POST /api/files/:id/index` | Chunk and embed a document | `api` + `answers` |
| `POST /api/qa/ask` | Grounded question answering | `api` + `answers` |
| `POST /api/experiments/run` | Multi-run comparison | `api` + `answers` |
| `GET /api/experiments/:runId` | Run detail | `api` |
| `POST /api/agent/ask` | Agentic retrieval loop | `api` + `answers` |

Limiter defaults are currently:

- `api`: 120 requests per 60 seconds
- `uploads`: 12 requests per 60 seconds
- `answers`: 30 requests per 60 seconds

## Building for Production

### Build Angular App

```bash
npm run build
```

Output will be in `dist/context-playground/`

### Runtime Configuration

Optional environment variables:

```bash
PORT=3000
ANGULAR_ORIGIN=http://localhost:4200
EMBEDDING_PROVIDER=hash
ANSWER_PROVIDER=extractive
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_EMBED_MODEL=nomic-embed-text
OLLAMA_CHAT_MODEL=llama3.1:8b
API_RATE_LIMIT_WINDOW_MS=60000
API_RATE_LIMIT_MAX=120
UPLOAD_RATE_LIMIT_MAX=12
ANSWER_RATE_LIMIT_MAX=30
MAX_UPLOAD_BYTES=15728640
```

Example stricter local hardening profile:

```bash
PORT=3000
ANGULAR_ORIGIN=http://localhost:4200
EMBEDDING_PROVIDER=hash
ANSWER_PROVIDER=extractive
API_RATE_LIMIT_WINDOW_MS=60000
API_RATE_LIMIT_MAX=80
UPLOAD_RATE_LIMIT_MAX=8
ANSWER_RATE_LIMIT_MAX=20
MAX_UPLOAD_BYTES=10485760
```

## Testing

Run unit tests:

```bash
ng test
```

Run all backend tests with one command:

```bash
npm run test:server
```

Run the full local verification pass for backend tests plus the Angular production build:

```bash
npm run verify
```

Run only the app-level negative and happy-path integration tests when you want to isolate HTTP workflow coverage:

```bash
npm run test:server:integration
```

The consolidated backend command currently covers:

- service-level unit tests for chunking and retrieval ranking
- app-level integration tests for upload -> index -> ask
- negative-path integration tests for invalid file type, oversized upload, low-confidence fallback, and rate-limit exhaustion
- schema-validation integration tests for `/api/files/:id/index`, `/api/qa/ask`, `/api/agent/ask`, and `/api/experiments/run`

During backend test runs, request lifecycle logging is suppressed automatically when `NODE_ENV=test` so CI output stays readable.

## Usage

1. Navigate to http://localhost:4200
2. View dashboard with server status
3. Go to "Data" section to manage items
4. Create, edit, and delete data items
5. Data persists in the backend server

## Technologies Used

- **Frontend**: Angular 17+, TypeScript, SCSS, RxJS
- **Backend**: Node.js, Express.js
- **Communication**: HTTP/REST, CORS
- **Build Tools**: Angular CLI, Webpack
- **Package Manager**: npm

## Environment Configuration

Create a `.env` file in the root directory for production settings:

```
PORT=3000
NODE_ENV=production
ANGULAR_PORT=4200
```

## Troubleshooting

### CORS Errors
- Ensure both servers are running
- Check that Angular is on localhost:4200
- Verify server is on localhost:3000

### Port Already in Use
- Change ports in server configuration
- Or kill existing processes on those ports

### Dependencies Installation Fails
- Clear npm cache: `npm cache clean --force`
- Delete node_modules: `rm -rf node_modules`
- Reinstall: `npm install`

## Next Steps

1. Replace the default hash/extractive providers with Ollama in local development.
2. Add queue-based async indexing retries.
3. Add unit tests for chunking and retrieval ranking.
4. Add rate limits and upload quotas.

## License

See LICENSE file for details.

## Support

For issues and questions, please refer to the documentation or create an issue in the repository.
