import { StepStatus } from "@/lib/types";

interface BadgeProps {
  status: StepStatus;
  hasStarted?: boolean;
}

const LABELS: Record<StepStatus, string> = {
  locked: "locked",
  active: "waiting for input",
  complete: "complete",
};

const STYLES: Record<StepStatus, string> = {
  locked: "bg-locked-bg text-locked-text",
  active: "bg-waiting-bg text-waiting-text",
  complete: "bg-accent-soft text-accent",
};

export function Badge({ status }: BadgeProps) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
