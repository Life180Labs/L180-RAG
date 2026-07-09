# RAG Pipeline Wizard

A step-by-step, genuinely-functional walkthrough of a Retrieval-Augmented
Generation (RAG) pipeline: chunk a document, embed it locally, store the
vectors, ask a question, retrieve the closest chunks, compose a grounded
prompt, generate a real answer with Gemini, and score that answer with an
LLM-as-judge evaluation pass.

## Answer evaluation

Step 7 automatically scores the generated answer (0–100) on five dimensions,
using the same Gemini model as an impartial judge given the question, the
exact retrieved context, and the answer:

- **Correctness** — is the answer factually accurate and logically sound?
- **Completeness** — does it address every part of the question, or leave gaps?
- **Faithfulness** — does it stick to the context without inventing claims?
- **Answer relevance** — does it directly address what was asked?
- **Context relevance** — were the retrieved chunks actually relevant/sufficient?

This is a judge call, not a ground-truth benchmark — there's no reference
answer to compare against, so treat scores as a second opinion, not gospel.
If the evaluation call fails or returns malformed JSON, the answer still
displays; only the score matrix is skipped.

## Chunking strategies

Step 1 supports 8 chunking strategies, selectable from a dropdown:

| Strategy | How it works |
| --- | --- |
| Fixed size | Sliding character window with overlap. |
| Sentence based | Packs sentences into a size budget, carrying trailing sentences forward as overlap. |
| Section based | Splits on document structure (markdown headers → paragraphs → lines). |
| Semantic | Groups consecutive sentences while their embeddings stay similar; a topic shift starts a new chunk. Calls the local embedding model during chunking. |
| Recursive text splitter | LangChain-style: recursively splits on a separator hierarchy until every piece fits the size budget. |
| Hybrid | Section based, then recursively splits any oversized section. |
| Hierarchical (multi-level) | Builds parent (section) chunks and child chunks inside each. Only children are embedded/searched; retrieval returns the matching child's *parent* text as grounding context ("small-to-big" retrieval). |
| Dynamic (query-aware) | Chunks coarsely up front. Once a question is asked, the single coarse chunk closest to it is automatically re-split into finer chunks before retrieval. |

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
- **Sentence splitting is a regex heuristic** (used by the sentence and
  semantic strategies), not a full NLP sentence tokenizer — it doesn't handle
  abbreviations or decimals perfectly.
- **Dynamic chunking only refines the single best-matching coarse chunk** per
  question, not the whole document — that's the point (query-focused, not
  exhaustive), but worth knowing if a second relevant region stays coarse.
- Embedding routes (`/api/embed`, `/api/query`) run on the Node.js runtime
  (not Edge), since the embedding model needs native ONNX bindings and
  filesystem access for model caching.

## Deployment

Deployed to Railway as a single Node.js instance. Set `GEMINI_API_KEY` in the
Railway project's environment variables. Because of the in-memory store, keep
the replica count at 1.
