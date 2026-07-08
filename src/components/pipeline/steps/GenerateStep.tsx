import { StepCard } from "@/components/pipeline/StepCard";
import { Button } from "@/components/ui/Button";
import { StepStatus } from "@/lib/types";

interface GenerateStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  answer: string | null;
  onSubmit: () => void;
}

export function GenerateStep({ status, busy, error, answer, onSubmit }: GenerateStepProps) {
  return (
    <StepCard
      stepNumber={7}
      title="Generate the answer"
      description="The composed prompt is sent to an LLM. The answer should be traceable directly back to the chunks above."
      status={status}
    >
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <Button busy={busy} onClick={onSubmit}>
        Generate answer
      </Button>
      {answer && (
        <div className="mt-3 rounded-lg border border-border bg-white p-3 text-sm text-foreground">
          {answer}
        </div>
      )}
    </StepCard>
  );
}
