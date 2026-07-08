import { ReactNode } from "react";
import { StepStatus } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";

interface StepCardProps {
  stepNumber: number;
  title: string;
  description: string;
  status: StepStatus;
  children: ReactNode;
}

export function StepCard({
  stepNumber,
  title,
  description,
  status,
  children,
}: StepCardProps) {
  const locked = status === "locked";

  return (
    <section
      className={`rounded-2xl border border-border bg-card p-5 transition-shadow ${
        status === "active" ? "shadow-card-active" : "shadow-card"
      } ${locked ? "opacity-50" : ""}`}
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {stepNumber}. {title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            {description}
          </p>
        </div>
        <Badge status={status} />
      </div>
      <div className={locked ? "pointer-events-none" : ""}>{children}</div>
    </section>
  );
}
