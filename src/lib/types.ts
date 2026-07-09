export type ChunkingStrategy =
  | "fixed"
  | "sentence"
  | "section"
  | "semantic"
  | "recursive"
  | "hybrid"
  | "hierarchical"
  | "dynamic";

export interface ChunkingParams {
  chunkSize: number;
  overlap: number;
  sentenceOverlap?: number;
  semanticThreshold?: number;
  parentChunkSize?: number;
  childChunkSize?: number;
  childOverlap?: number;
}

export interface Chunk {
  id: string;
  index: number;
  text: string;
  startOffset: number;
  endOffset: number;
  parentId?: string;
  level?: "parent" | "child";
}

export interface EmbeddedChunk extends Chunk {
  vector: number[];
}

export interface RetrievedChunk extends EmbeddedChunk {
  score: number;
  parentText?: string;
}

export interface ComposedPrompt {
  system: string;
  user: string;
}

export interface DynamicRefinement {
  replacedIds: string[];
  addedChunks: Chunk[];
}

export interface MetricScore {
  score: number;
  justification: string;
}

export interface EvaluationResult {
  correctness: MetricScore;
  completeness: MetricScore;
  faithfulness: MetricScore;
  answerRelevance: MetricScore;
  contextRelevance: MetricScore;
}

export type StepId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type StepStatus = "locked" | "active" | "complete";

export interface SessionState {
  createdAt: number;
  lastActiveAt: number;

  sourceText: string | null;
  chunkingStrategy: ChunkingStrategy;
  chunkingParams: ChunkingParams | null;
  chunks: Chunk[];
  parentChunks: Chunk[];

  embeddedChunks: EmbeddedChunk[];
  topTerms: Record<string, [string, number][]>;

  persistedAt: number | null;

  question: string | null;
  questionVector: number[] | null;
  dynamicRefinement: DynamicRefinement | null;

  topK: number;
  retrieved: RetrievedChunk[];

  composedPrompt: ComposedPrompt | null;

  answer: string | null;
  evaluation: EvaluationResult | null;
}
