import { StepId, StepStatus } from "@/lib/types";

const STEPS: { id: StepId; title: string; subtitle: string }[] = [
  { id: 1, title: "Chunk", subtitle: "split text" },
  { id: 2, title: "Embed", subtitle: "vectorize" },
  { id: 3, title: "Store", subtitle: "persist" },
  { id: 4, title: "Query", subtitle: "ask" },
  { id: 5, title: "Retrieve", subtitle: "top-N" },
  { id: 6, title: "Compose", subtitle: "prompt" },
  { id: 7, title: "Answer", subtitle: "call LLM" },
];

interface ProgressSidebarProps {
  statuses: Record<StepId, StepStatus>;
}

export function ProgressSidebar({ statuses }: ProgressSidebarProps) {
  return (
    <nav className="flex flex-col">
      {STEPS.map((step, i) => {
        const status = statuses[step.id];
        const isLast = i === STEPS.length - 1;
        return (
          <div key={step.id} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${
                  status === "complete"
                    ? "border-accent bg-accent text-white"
                    : status === "active"
                    ? "border-accent text-accent bg-white"
                    : "border-border text-text-muted bg-white"
                }`}
              >
                {status === "complete" ? "✓" : step.id}
              </div>
              {!isLast && (
                <div
                  className={`w-px flex-1 ${
                    status === "complete" ? "bg-accent" : "bg-border"
                  }`}
                  style={{ minHeight: "1.5rem" }}
                />
              )}
            </div>
            <div className="pb-6">
              <div
                className={`text-sm font-medium ${
                  status === "locked" ? "text-text-muted" : "text-foreground"
                }`}
              >
                {step.title}
              </div>
              <div className="text-xs text-text-muted">{step.subtitle}</div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
