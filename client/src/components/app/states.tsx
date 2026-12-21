import type { ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/queryClient";

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-muted-foreground" data-testid="state-loading">
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

export function FullPageLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <LoadingBlock />
    </div>
  );
}

export function ErrorBlock({ error, onRetry, title = "We could not load this" }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-5" data-testid="state-error">
      <p className="flex items-center gap-2 font-bold text-destructive">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
        {title}
      </p>
      <p className="mt-2">{errorMessage(error)}</p>
      {onRetry && (
        <Button size="tap" variant="outline" className="mt-4 w-full" onClick={onRetry} data-testid="button-retry">
          Try again
        </Button>
      )}
    </div>
  );
}

export function InlineError({ children, id }: { children: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 font-medium text-destructive" data-testid="text-form-error">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card p-6 text-center" data-testid="state-empty">
      <h2 className="text-lg font-bold">{title}</h2>
      {children && <p className="mt-2 text-muted-foreground">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "", ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-xl border bg-card p-4 ${className}`} {...rest}>
      {children}
    </div>
  );
}

/** A labelled form field with room for a hint and an error. */
export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block font-bold">
        {label}
      </label>
      {hint && <p id={`${htmlFor}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

export const inputClass =
  "block h-12 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-60";
