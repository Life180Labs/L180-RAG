import { StepCard } from "@/components/pipeline/StepCard";
import { StrategyGuide } from "@/components/pipeline/StrategyGuide";
import { TextArea } from "@/components/ui/TextArea";
import { NumberField } from "@/components/ui/NumberField";
import { Slider } from "@/components/ui/Slider";
import { Button } from "@/components/ui/Button";
import { Chunk, ChunkingParams, ChunkingStrategy, StepStatus } from "@/lib/types";
import { MIN_SOURCE_TEXT_LENGTH } from "@/lib/constants";

interface ChunkStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  sourceText: string;
  onSourceTextChange: (value: string) => void;
  strategy: ChunkingStrategy;
  onStrategyChange: (value: ChunkingStrategy) => void;
  params: ChunkingParams;
  onParamsChange: (patch: Partial<ChunkingParams>) => void;
  onSubmit: () => void;
  chunks: Chunk[] | null;
  parentChunks: Chunk[] | null;
}

const STRATEGY_OPTIONS: { value: ChunkingStrategy; label: string }[] = [
  { value: "fixed", label: "Fixed size" },
  { value: "sentence", label: "Sentence based" },
  { value: "section", label: "Section based" },
  { value: "semantic", label: "Semantic" },
  { value: "recursive", label: "Recursive text splitter" },
  { value: "hybrid", label: "Hybrid" },
  { value: "hierarchical", label: "Hierarchical (multi-level)" },
  { value: "dynamic", label: "Dynamic (query-aware)" },
];

const STRATEGY_DESCRIPTIONS: Record<ChunkingStrategy, string> = {
  fixed: "Paste any text. We'll slice it into overlapping windows — the raw units that get embedded and retrieved later.",
  sentence: "Sentences are packed sequentially into chunks up to a size budget, carrying a few trailing sentences forward for continuity.",
  section: "Splits on document structure (markdown headers, then paragraphs, then lines) so each chunk stays a coherent unit.",
  semantic: "Groups consecutive sentences while their embeddings stay similar; a topic shift starts a new chunk. Calls the local embedding model during chunking.",
  recursive: "Recursively splits on a hierarchy of separators (paragraphs → lines → sentences → words) until every piece fits the size budget.",
  hybrid: "Splits on document structure first, then recursively splits any section that's still too large.",
  hierarchical: "Builds parent (section) chunks and smaller child chunks inside each. Retrieval searches children but grounds answers in the parent's fuller context.",
  dynamic: "Chunks coarsely up front; once you ask a question, the region closest to it is automatically re-split into finer chunks.",
};

function isSectionLike(strategy: ChunkingStrategy) {
  return strategy === "section";
}

export function ChunkStep({
  status,
  busy,
  error,
  sourceText,
  onSourceTextChange,
  strategy,
  onStrategyChange,
  params,
  onParamsChange,
  onSubmit,
  chunks,
  parentChunks,
}: ChunkStepProps) {
  const tooShort = sourceText.trim().length < MIN_SOURCE_TEXT_LENGTH;

  const invalidParams = (() => {
    if (strategy === "hierarchical") {
      const { parentChunkSize = 0, childChunkSize = 0, childOverlap = 0 } = params;
      if (parentChunkSize < 40) return "Parent chunk size must be at least 40.";
      if (childChunkSize < 20) return "Child chunk size must be at least 20.";
      if (childChunkSize >= parentChunkSize) return "Child chunk size must be smaller than the parent chunk size.";
      if (childOverlap < 0 || childOverlap >= childChunkSize) {
        return "Child overlap must be 0 or greater and smaller than the child chunk size.";
      }
      return null;
    }
    if (isSectionLike(strategy)) return null;
    if (params.chunkSize < 20) return "Chunk size must be at least 20.";
    if (strategy === "sentence") {
      if ((params.sentenceOverlap ?? 0) < 0) return "Sentence overlap must be 0 or greater.";
      return null;
    }
    if (strategy === "semantic") {
      const t = params.semanticThreshold ?? 0;
      if (t < 0 || t > 1) return "Semantic threshold must be between 0 and 1.";
      return null;
    }
    if (params.overlap < 0 || params.overlap >= params.chunkSize) {
      return "Overlap must be 0 or greater and smaller than the chunk size.";
    }
    return null;
  })();

  const disabled = tooShort || invalidParams !== null;

  return (
    <StepCard
      stepNumber={1}
      title="Chunk the document"
      description={STRATEGY_DESCRIPTIONS[strategy]}
      status={status}
    >
      <TextArea
        rows={5}
        placeholder="Paste an article, README, or notes here..."
        value={sourceText}
        onChange={(e) => onSourceTextChange(e.target.value)}
      />
      <p className="mt-1.5 text-xs text-text-muted">
        {tooShort
          ? `Add at least ${MIN_SOURCE_TEXT_LENGTH} characters before chunking.`
          : "Ready to chunk."}
      </p>

      <div className="mt-3">
        <label className="mb-1 block text-xs text-text-muted">Chunking strategy</label>
        <select
          value={strategy}
          onChange={(e) => onStrategyChange(e.target.value as ChunkingStrategy)}
          className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent-soft focus:border-accent"
        >
          {STRATEGY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <StrategyGuide onSelectStrategy={onStrategyChange} activeStrategy={strategy} />

      {strategy === "section" && (
        <p className="mt-3 text-xs text-text-muted">
          No size parameters needed — chunks follow the document&apos;s own structure.
        </p>
      )}

      {(strategy === "fixed" || strategy === "recursive" || strategy === "hybrid" || strategy === "dynamic") && (
        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs text-text-muted">
              {strategy === "dynamic" ? "Fine chunk size (characters)" : "Chunk size (characters)"}
            </label>
            <NumberField
              value={params.chunkSize}
              onChange={(v) => onParamsChange({ chunkSize: v })}
              min={20}
            />
            <p className="mt-1 text-xs text-text-muted">
              {strategy === "dynamic"
                ? "Size used when refining chunks near your question. Initial pass is coarser."
                : "How many characters go into each chunk."}
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Sliding window overlap</label>
            <NumberField value={params.overlap} onChange={(v) => onParamsChange({ overlap: v })} min={0} />
            <p className="mt-1 text-xs text-text-muted">
              Characters repeated between consecutive chunks, so context isn&apos;t lost at the cut.
            </p>
          </div>
        </div>
      )}

      {strategy === "sentence" && (
        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs text-text-muted">Chunk size (characters)</label>
            <NumberField
              value={params.chunkSize}
              onChange={(v) => onParamsChange({ chunkSize: v })}
              min={20}
            />
            <p className="mt-1 text-xs text-text-muted">Target size budget per chunk, in whole sentences.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Sentence overlap</label>
            <NumberField
              value={params.sentenceOverlap ?? 0}
              onChange={(v) => onParamsChange({ sentenceOverlap: v })}
              min={0}
            />
            <p className="mt-1 text-xs text-text-muted">
              Trailing sentences repeated at the start of the next chunk.
            </p>
          </div>
        </div>
      )}

      {strategy === "semantic" && (
        <div className="mt-3 space-y-3">
          <div>
            <label className="mb-1 block text-xs text-text-muted">Max chunk size (characters)</label>
            <NumberField
              value={params.chunkSize}
              onChange={(v) => onParamsChange({ chunkSize: v })}
              min={20}
            />
          </div>
          <Slider
            label="Similarity threshold"
            value={Math.round((params.semanticThreshold ?? 0.55) * 100)}
            min={0}
            max={100}
            onChange={(v) => onParamsChange({ semanticThreshold: v / 100 })}
          />
          <p className="text-xs text-text-muted">
            Lower threshold → fewer, larger chunks. Higher threshold → more, tighter chunks that break on smaller topic shifts.
          </p>
        </div>
      )}

      {strategy === "hierarchical" && (
        <div className="mt-3 grid grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs text-text-muted">Parent chunk size</label>
            <NumberField
              value={params.parentChunkSize ?? 600}
              onChange={(v) => onParamsChange({ parentChunkSize: v })}
              min={40}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Child chunk size</label>
            <NumberField
              value={params.childChunkSize ?? 150}
              onChange={(v) => onParamsChange({ childChunkSize: v })}
              min={20}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Child overlap</label>
            <NumberField
              value={params.childOverlap ?? 30}
              onChange={(v) => onParamsChange({ childOverlap: v })}
              min={0}
            />
          </div>
        </div>
      )}

      {invalidParams && !tooShort && <p className="mt-2 text-xs text-red-600">{invalidParams}</p>}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <Button className="mt-4" busy={busy} disabled={disabled} onClick={onSubmit}>
        Chunk text
      </Button>

      {strategy === "hierarchical" && parentChunks && parentChunks.length > 0 ? (
        <div className="mt-4 space-y-4">
          {parentChunks.map((parent) => {
            const children = (chunks ?? []).filter((c) => c.parentId === parent.id);
            return (
              <div key={parent.id} className="rounded-2xl border border-border bg-white p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-accent">Parent {parent.id}</span>
                  <span className="text-xs text-text-muted">{children.length} child chunks</span>
                </div>
                <p className="mb-3 line-clamp-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-text-muted">
                  {parent.text}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {children.map((child) => (
                    <div key={child.id} className="rounded-xl bg-chunk-card p-3">
                      <div className="mb-1 text-xs font-bold text-accent">{child.id}</div>
                      <p className="line-clamp-4 whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                        {child.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        chunks &&
        chunks.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {chunks.map((chunk, i) => (
              <div key={chunk.id} className="rounded-2xl bg-chunk-card p-4">
                <div className="mb-1.5 text-xs font-bold text-accent">#{chunk.index}</div>
                <p className="line-clamp-5 whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                  {chunk.text}
                </p>
                {i < chunks.length - 1 && (
                  <div className="mt-2 text-right text-xs font-medium text-overlap">overlap →</div>
                )}
              </div>
            ))}
          </div>
        )
      )}
    </StepCard>
  );
}
