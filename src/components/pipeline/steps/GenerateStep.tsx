import { StepCard } from "@/components/pipeline/StepCard";
import { Button } from "@/components/ui/Button";
import { EvaluationResult, MetricScore, StepStatus } from "@/lib/types";

interface GenerateStepProps {
  status: StepStatus;
  busy: boolean;
  error: string | null;
  answer: string | null;
  evaluation: EvaluationResult | null;
  onSubmit: () => void;
}

const METRIC_LABELS: Record<keyof EvaluationResult, string> = {
  correctness: "Correctness",
  completeness: "Completeness",
  faithfulness: "Faithfulness",
  answerRelevance: "Answer relevance",
  contextRelevance: "Context relevance",
};

const METRIC_ORDER = Object.keys(METRIC_LABELS) as (keyof EvaluationResult)[];

function scoreBarColor(score: number) {
  if (score >= 75) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}

function overallScore(evaluation: EvaluationResult): number {
  const scores = METRIC_ORDER.map((key) => evaluation[key].score);
  return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
}

function MetricRow({ label, metric }: { label: string; metric: MetricScore }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-text-muted">{metric.score}/100</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-locked-bg">
        <div
          className={`h-1.5 rounded-full ${scoreBarColor(metric.score)}`}
          style={{ width: `${metric.score}%` }}
        />
      </div>
      {metric.justification && (
        <p className="mt-1 text-xs text-text-muted">{metric.justification}</p>
      )}
    </div>
  );
}

export function GenerateStep({
  status,
  busy,
  error,
  answer,
  evaluation,
  onSubmit,
}: GenerateStepProps) {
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
      {evaluation && (
        <div className="mt-3 rounded-2xl border border-border bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Evaluation</span>
            <span className="text-xs font-semibold text-accent">
              overall {overallScore(evaluation)}/100
            </span>
          </div>
          <div className="space-y-3">
            {METRIC_ORDER.map((key) => (
              <MetricRow key={key} label={METRIC_LABELS[key]} metric={evaluation[key]} />
            ))}
          </div>
          <p className="mt-3 text-xs text-text-muted">
            Scored by the same LLM acting as an impartial judge, given the question, the exact
            retrieved context, and this answer — not a rigorous ground-truth benchmark.
          </p>
        </div>
      )}
    </StepCard>
  );
}
