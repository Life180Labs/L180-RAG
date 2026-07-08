# RAG Pipeline Wizard

A step-by-step, genuinely-functional walkthrough of a Retrieval-Augmented
Generation (RAG) pipeline: chunk a document, embed it locally, store the
vectors, ask a question, retrieve the closest chunks, compose a grounded
prompt, and generate a real answer with Gemini.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # then fill in GEMINI_API_KEY
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Used server-side to call the Gemini API for the final "Generate answer" step. Get one from [Google AI Studio](https://aistudio.google.com/apikey). |
| `TRANSFORMERS_CACHE_DIR` | No | Where the local embedding model (ONNX) is cached. Defaults to `/tmp/transformers-cache`. |

No embedding API key is needed — embeddings are computed locally in a Node.js
API route via `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`,
384 dimensions).

## Architecture notes / known limitations

- **In-memory, per-session vector store.** Chunks and their embeddings are
  held in a server-side `Map` keyed by an httpOnly session cookie — there is
  no database. This means the store does **not** survive a server restart and
  does **not** work across multiple instances. Run this as a **single
  instance** (no horizontal autoscaling).
- **Session resets on page reload.** Refreshing the page clears both the
  client UI state and the server-side session, so the wizard always restarts
  cleanly from step 1 rather than resuming a half-finished pipeline.
- **The "term weight" bars in step 2 are an approximation.** They're a simple
  term-frequency heuristic over each chunk's own text, meant to give an
  intuitive sense of which words influenced the chunk — not a rigorous
  decomposition of the embedding vector itself.
- Embedding routes (`/api/embed`, `/api/query`) run on the Node.js runtime
  (not Edge), since the embedding model needs native ONNX bindings and
  filesystem access for model caching.

## Deployment

Deployed to Railway as a single Node.js instance. Set `GEMINI_API_KEY` in the
Railway project's environment variables. Because of the in-memory store, keep
the replica count at 1.
