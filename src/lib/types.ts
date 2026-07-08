export interface Chunk {
  id: string;
  index: number;
  text: string;
  startOffset: number;
  endOffset: number;
}

export interface EmbeddedChunk extends Chunk {
  vector: number[];
}

export interface RetrievedChunk extends EmbeddedChunk {
  score: number;
}

export interface ComposedPrompt {
  system: string;
  user: string;
}

export type StepId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type StepStatus = "locked" | "active" | "complete";

export interface SessionState {
  createdAt: number;
  lastActiveAt: number;

  sourceText: string | null;
  chunkParams: { chunkSize: number; overlap: number } | null;
  chunks: Chunk[];

  embeddedChunks: EmbeddedChunk[];
  topTerms: Record<string, [string, number][]>;

  persistedAt: number | null;

  question: string | null;
  questionVector: number[] | null;

  topK: number;
  retrieved: RetrievedChunk[];

  composedPrompt: ComposedPrompt | null;

  answer: string | null;
}
