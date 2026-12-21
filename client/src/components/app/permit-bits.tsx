import { CheckCircle2, Clock, CircleDashed, XCircle, AlertTriangle } from "lucide-react";
import { STATUS_LABEL, type PermitStatus } from "@/lib/permit-helpers";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<PermitStatus, { className: string; icon: typeof Clock }> = {
  draft: { className: "bg-muted text-foreground border-border", icon: CircleDashed },
  pending: { className: "bg-primary/10 text-primary border-primary/30", icon: Clock },
  approved: { className: "bg-success-soft text-success border-success/40", icon: CheckCircle2 },
  expired: { className: "bg-warn-soft text-warn-strong border-warn-border", icon: AlertTriangle },
  rejected: { className: "bg-destructive/10 text-destructive border-destructive/30", icon: XCircle },
};

export function StatusPill({ status }: { status: PermitStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-bold", style.className)} data-testid="status-pill">
      <style.icon className="h-4 w-4" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-bold" data-testid="text-progress">
          {done} of {total} done
        </span>
      </div>
      <div
        className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${total} done`}
      >
        <div className={cn("h-full rounded-full", percent === 100 ? "bg-success" : "bg-primary")} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
