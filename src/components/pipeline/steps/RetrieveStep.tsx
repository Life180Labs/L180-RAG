import { StepCard } from "@/components/pipeline/StepCard";
import { Slider } from "@/components/ui/Slider";
import { RetrievedChunk, StepStatus } from "@/lib/types";
import { MAX_TOP_K, MIN_TOP_K } from "@/lib/constants";

interface RetrieveStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  topK: number;
  onTopKChange: (value: number) => void;
  retrieved: RetrievedChunk[] | null;
}

export function RetrieveStep({
  status,
  busy,
  error,
  topK,
  onTopKChange,
  retrieved,
}: RetrieveStepProps) {
  return (
    <StepCard
      stepNumber={5}
      title="Retrieve top-K matching chunks"
      description="We rank every stored chunk by cosine similarity to your query vector, and keep the closest K."
      status={status}
    >
      <Slider
        label="Top-K"
        value={topK}
        min={MIN_TOP_K}
        max={MAX_TOP_K}
        onChange={onTopKChange}
        disabled={busy}
      />
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {retrieved && retrieved.length > 0 && (
        <ol className="mt-3 space-y-2">
          {retrieved.map((chunk) => (
            <li key={chunk.id} className="rounded-lg border border-border bg-white p-2 text-xs">
              <div className="mb-1 text-text-muted">score {chunk.score.toFixed(3)}</div>
              <div className="line-clamp-2 text-foreground">{chunk.text}</div>
              {chunk.parentText && (
                <div className="mt-1.5 rounded-lg bg-accent-soft p-2">
                  <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                    Parent context used for grounding
                  </div>
                  <div className="line-clamp-3 text-text-muted">{chunk.parentText}</div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </StepCard>
  );
}
