import { StepCard } from "@/components/pipeline/StepCard";
import { Button } from "@/components/ui/Button";
import { StepStatus } from "@/lib/types";

interface StoreSummary {
  storedCount: number;
  dims: number;
}

interface StoreStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  summary: StoreSummary | null;
  onSubmit: () => void;
}

export function StoreStep({ status, busy, error, summary, onSubmit }: StoreStepProps) {
  return (
    <StepCard
      stepNumber={3}
      title="Save to the vector store"
      description="Vectors + their source text get committed to a server-side store keyed to your session, so they can be searched later at query time."
      status={status}
    >
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <Button busy={busy} onClick={onSubmit}>
        Save chunks to vector store
      </Button>
      {summary && (
        <p className="mt-3 text-xs text-text-muted">
          {summary.storedCount} vectors saved, {summary.dims} dimensions each.
        </p>
      )}
    </StepCard>
  );
}
