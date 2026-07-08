import { StepCard } from "@/components/pipeline/StepCard";
import { Button } from "@/components/ui/Button";
import { StepStatus, EmbeddedChunk } from "@/lib/types";

interface EmbedStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  embeddedChunks: EmbeddedChunk[] | null;
  topTerms: Record<string, [string, number][]>;
  onSubmit: () => void;
}

export function EmbedStep({
  status,
  busy,
  error,
  embeddedChunks,
  topTerms,
  onSubmit,
}: EmbedStepProps) {
  return (
    <StepCard
      stepNumber={2}
      title="Create vector embeddings"
      description="Each chunk becomes a numeric fingerprint of its meaning, instead of showing the raw numbers, we show which words that actually shaped the fingerprint — the heavier the bar, the more that word defined the chunk's vector."
      status={status}
    >
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <Button busy={busy} onClick={onSubmit}>
        Create embeddings
      </Button>
      {busy && (
        <p className="mt-2 text-xs text-text-muted">
          First run loads the local embedding model — this can take up to 30s.
        </p>
      )}
      {embeddedChunks && embeddedChunks.length > 0 && (
        <div className="mt-4 space-y-3">
          {embeddedChunks.slice(0, 3).map((chunk) => (
            <div key={chunk.id} className="text-xs">
              <div className="mb-1 text-text-muted">
                Chunk {chunk.index + 1} · {chunk.vector.length} dims
              </div>
              <div className="space-y-1">
                {(topTerms[chunk.id] ?? []).map(([term, weight]) => (
                  <div key={term} className="flex items-center gap-2">
                    <span className="w-20 truncate text-text-muted">{term}</span>
                    <div className="h-1.5 flex-1 rounded-full bg-accent-soft">
                      <div
                        className="h-1.5 rounded-full bg-accent"
                        style={{ width: `${Math.min(weight * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </StepCard>
  );
}
