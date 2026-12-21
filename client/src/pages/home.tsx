import { Link } from "wouter";
import { ArrowRight, CalendarClock, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { Card, ErrorBlock, LoadingBlock } from "@/components/app/states";
import { ProgressBar, StatusPill } from "@/components/app/permit-bits";
import { useAuth } from "@/hooks/use-auth";
import { usePermitData } from "@/hooks/use-permit-data";
import {
  DUE_SOON_DAYS,
  PERMIT_KIND_LABEL,
  checklistProgress,
  daysUntil,
  dueText,
  effectiveStatus,
  formatDate,
  nextStep,
  type PermitKind,
} from "@/lib/permit-helpers";
import { HomeToolCard } from "@/components/app/tool-card";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const { user } = useAuth();
  const { profiles, permits, townsById, isLoading, error, refetch } = usePermitData();

  if (isLoading) {
    return (
      <AppShell>
        <LoadingBlock label="Loading your permits" />
      </AppShell>
    );
  }
  if (error) {
    return (
      <AppShell title="Home">
        <ErrorBlock error={error} onRetry={refetch} />
      </AppShell>
    );
  }

  const step = nextStep(profiles, permits, townsById);
  const due = permits
    .map((permit) => ({ permit, days: daysUntil(permit.expiryDate) }))
    .filter((x) => x.days !== null && x.days <= DUE_SOON_DAYS && ["approved", "expired"].includes(effectiveStatus(x.permit)))
    .sort((a, b) => (a.days as number) - (b.days as number));
  const open = permits.filter((p) => ["draft", "pending"].includes(effectiveStatus(p)));

  return (
    <AppShell>
      <p className="text-muted-foreground" data-testid="text-greeting">
        {user?.firstName ? `Hi ${user.firstName}.` : "Hi."} Here is what to do next.
      </p>

      <section
        aria-labelledby="next-step-title"
        className={cn(
          "mt-3 rounded-2xl border-2 p-5",
          step.tone === "urgent" ? "border-warn-border bg-warn-soft" : step.tone === "calm" ? "border-success/40 bg-success-soft" : "border-primary bg-card",
        )}
        data-testid="card-next-step"
      >
        <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Next step</p>
        <h1 id="next-step-title" className="mt-1 text-2xl font-bold leading-tight" data-testid="text-next-step">
          {step.title}
        </h1>
        <p className="mt-2">{step.detail}</p>
        <Button asChild size="tap" className="mt-4 w-full" data-testid="button-next-step">
          <Link href={step.href}>
            {step.action}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <section aria-labelledby="due-title" className="mt-8">
        <h2 id="due-title" className="text-lg font-bold">Due soon</h2>
        {due.length === 0 ? (
          <Card className="mt-3 flex items-start gap-3" data-testid="due-empty">
            <CalendarClock className="mt-0.5 h-6 w-6 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-muted-foreground">
              {permits.some((p) => p.expiryDate)
                ? `Nothing runs out in the next ${DUE_SOON_DAYS} days.`
                : "Nothing yet. When a permit is approved, save its end date and it will show up here before it runs out."}
            </p>
          </Card>
        ) : (
          <ul className="mt-3 space-y-3">
            {due.map(({ permit, days }) => (
              <li key={permit.id}>
                <Link
                  href={`/permits/${permit.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-warn-border bg-card p-4"
                  data-testid={`due-${permit.id}`}
                >
                  <span>
                    <span className="block font-bold">
                      {(permit.townId && townsById.get(permit.townId)?.townName) || "Permit"} · {PERMIT_KIND_LABEL[permit.permitType as PermitKind]}
                    </span>
                    <span className="block font-medium text-warn-strong">
                      {dueText(days as number)} ({formatDate(permit.expiryDate)})
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {open.length > 0 && (
        <section aria-labelledby="open-title" className="mt-8">
          <h2 id="open-title" className="text-lg font-bold">In progress</h2>
          <ul className="mt-3 space-y-3">
            {open.map((permit) => {
              const town = permit.townId ? townsById.get(permit.townId) : undefined;
              const { done, total } = checklistProgress(permit, town);
              return (
                <li key={permit.id}>
                  <Link href={`/permits/${permit.id}`} className="block rounded-xl border bg-card p-4" data-testid={`open-${permit.id}`}>
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-bold">
                        {town?.townName ?? "Permit"} · {PERMIT_KIND_LABEL[permit.permitType as PermitKind]}
                      </span>
                      <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </span>
                    <span className="mt-2 block">
                      <StatusPill status={effectiveStatus(permit)} />
                    </span>
                    <span className="mt-3 block">
                      <ProgressBar done={done} total={total} label="Checklist" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {user && profiles.length > 0 && <HomeToolCard userId={user.id} dismissed={user.dismissedTools} />}
    </AppShell>
  );
}
