import { StepCard } from "@/components/pipeline/StepCard";
import { TextInput } from "@/components/ui/TextInput";
import { Button } from "@/components/ui/Button";
import { DynamicRefinement, StepStatus } from "@/lib/types";

interface QueryStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  question: string;
  onQuestionChange: (value: string) => void;
  onSubmit: () => void;
  dynamicRefinement: DynamicRefinement | null;
}

export function QueryStep({
  status,
  busy,
  error,
  question,
  onQuestionChange,
  onSubmit,
  dynamicRefinement,
}: QueryStepProps) {
  return (
    <StepCard
      stepNumber={4}
      title="Ask a question"
      description="Your question is embedded with the exact same method, so it lands in the same vector space as the chunks."
      status={status}
    >
      <div className="flex gap-2">
        <TextInput
          placeholder="e.g. Why does chunking matter?"
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
        />
        <Button busy={busy} disabled={question.trim().length === 0} onClick={onSubmit}>
          Ask
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {dynamicRefinement && (
        <p className="mt-2 text-xs text-overlap">
          Refined chunk {dynamicRefinement.replacedIds.join(", ")} into{" "}
          {dynamicRefinement.addedChunks.length} finer chunks based on your question.
        </p>
      )}
    </StepCard>
  );
}
