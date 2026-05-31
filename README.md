# Context Playground — Developer Brief

## What Is It?

Upload documents, ask questions, get AI answers.

The app searches your uploaded docs for relevant sections and sends them to an AI.
Users can tweak how that search works and see how it affects the answers.

---

## How It Works

```
1. User uploads a PDF or Word file
2. App splits it into small chunks and indexes them
3. User asks a question
4. App finds the most relevant chunks
5. Chunks + question are sent to AI
6. AI returns an answer
```

That's it. Everything else in the app is just experimenting with step 4.

---

## What Users Can Experiment With

- **Chunk size** — smaller chunks are more precise, larger chunks have more context
- **Top-K** — how many chunks to send to the AI (3 vs 5 vs 10)
- **Memory** — does the AI remember previous messages or start fresh each time

Users can compare results side by side and see what works best.

---

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js + TypeScript + Tailwind CSS + ShadCN UI |
| Backend | NestJS (Node.js + TypeScript) |
| Database | PostgreSQL + pgvector |
| File Parsing | pdf-parse, mammoth |
| AI | Anthropic / OpenAI API |
| Storage | Local filesystem / MinIO |

---

## Coming from .NET / PHP

- **NestJS** is basically ASP.NET Core — Controllers, Services, Modules, same idea
- **TypeScript** is like C# but for JavaScript — types, interfaces, async/await all work the same
- **npm** is your NuGet / Composer
- **pgvector** is a Postgres extension for AI search — only new thing, just a special column type

---

## New Concepts (Only 2 That Matter)

**Chunking** — instead of storing a whole document, split it into paragraphs or sections.
Each chunk is stored and searched independently.

**Embeddings + Vector Search** — instead of `LIKE '%keyword%'`, text is converted to numbers
and searched by meaning. pgvector handles this inside Postgres, nothing exotic.

---

## Build Order

1. File upload + text extraction
2. Split text into chunks, store in DB
3. Generate embeddings, store as vectors
4. Search chunks by question
5. Send results to AI, return answer
6. Build the UI on top

---

> Simple rule: get a basic upload → search → answer flow working first.
> Add the experiment controls after that baseline is solid.
