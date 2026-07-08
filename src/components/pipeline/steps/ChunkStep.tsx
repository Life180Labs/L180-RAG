import { StepCard } from "@/components/pipeline/StepCard";
import { TextArea } from "@/components/ui/TextArea";
import { NumberField } from "@/components/ui/NumberField";
import { Button } from "@/components/ui/Button";
import { Chunk, StepStatus } from "@/lib/types";
import { MIN_SOURCE_TEXT_LENGTH } from "@/lib/constants";

interface ChunkStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  sourceText: string;
  onSourceTextChange: (value: string) => void;
  chunkSize: number;
  onChunkSizeChange: (value: number) => void;
  overlap: number;
  onOverlapChange: (value: number) => void;
  onSubmit: () => void;
  chunks: Chunk[] | null;
}

export function ChunkStep({
  status,
  busy,
  error,
  sourceText,
  onSourceTextChange,
  chunkSize,
  onChunkSizeChange,
  overlap,
  onOverlapChange,
  onSubmit,
  chunks,
}: ChunkStepProps) {
  const tooShort = sourceText.trim().length < MIN_SOURCE_TEXT_LENGTH;
  const invalidOverlap = chunkSize < 20 || overlap < 0 || overlap >= chunkSize;
  const disabled = tooShort || invalidOverlap;

  return (
    <StepCard
      stepNumber={1}
      title="Chunk the document"
      description="Paste any text. We'll slice it into overlapping windows — the raw units that get embedded and retrieved later."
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
      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-xs text-text-muted">
            Chunk size (characters)
          </label>
          <NumberField value={chunkSize} onChange={onChunkSizeChange} min={20} />
          <p className="mt-1 text-xs text-text-muted">
            How many characters go into each chunk.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">
            Sliding window overlap
          </label>
          <NumberField value={overlap} onChange={onOverlapChange} min={0} />
          <p className="mt-1 text-xs text-text-muted">
            Characters repeated between consecutive chunks, so context isn&apos;t lost at the
            cut.
          </p>
        </div>
      </div>
      {invalidOverlap && !tooShort && (
        <p className="mt-2 text-xs text-red-600">
          Overlap must be 0 or greater and smaller than the chunk size.
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <Button
        className="mt-4"
        busy={busy}
        disabled={disabled}
        onClick={onSubmit}
      >
        Chunk text
      </Button>
      {chunks && chunks.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {chunks.map((chunk, i) => (
            <div
              key={chunk.id}
              className="rounded-2xl bg-chunk-card p-4"
            >
              <div className="mb-1.5 text-xs font-bold text-accent">#{chunk.index}</div>
              <p className="line-clamp-5 whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                {chunk.text}
              </p>
              {i < chunks.length - 1 && (
                <div className="mt-2 text-right text-xs font-medium text-overlap">
                  overlap →
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </StepCard>
  );
}
