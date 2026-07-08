import { StepCard } from "@/components/pipeline/StepCard";
import { ComposedPrompt, StepStatus } from "@/lib/types";

interface ComposeStepProps {
  status: StepStatus;
  error: string | null;
  composedPrompt: ComposedPrompt | null;
}

export function ComposeStep({ status, error, composedPrompt }: ComposeStepProps) {
  return (
    <StepCard
      stepNumber={6}
      title="Compose the grounded prompt"
      description="The retrieved chunks are stitched into a system prompt that instructs the model to answer strictly from this context."
      status={status}
    >
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-white p-3 font-mono text-xs text-foreground">
        {composedPrompt
          ? `${composedPrompt.system}\n\n---\n\n${composedPrompt.user}`
          : ""}
      </pre>
    </StepCard>
  );
}
