import { Link } from "wouter";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/app/states";
import { ProgressBar, StatusPill } from "@/components/app/permit-bits";
import { TownStatus } from "@/components/app/town-status";
import { usePermitData } from "@/hooks/use-permit-data";
import { PERMIT_KIND_LABEL, checklistProgress, dueText, daysUntil, effectiveStatus, type PermitKind } from "@/lib/permit-helpers";
import type { Permit } from "@shared/schema";

export default function PermitsPage() {
  const { permits, townsById, isLoading, error, refetch } = usePermitData();

  if (isLoading) {
    return (
      <AppShell title="My permits">
        <LoadingBlock label="Loading your permits" />
      </AppShell>
    );
  }
  if (error) {
    return (
      <AppShell title="My permits">
        <ErrorBlock error={error} onRetry={refetch} />
      </AppShell>
    );
  }

  const groups = new Map<string, Permit[]>();
  permits.forEach((permit) => {
    const key = permit.townId ?? "none";
    groups.set(key, [...(groups.get(key) ?? []), permit]);
  });
  const sorted = Array.from(groups.entries()).sort((a, b) =>
    (townsById.get(a[0])?.townName ?? "").localeCompare(townsById.get(b[0])?.townName ?? ""),
  );

  return (
    <AppShell title="My permits">
      {permits.length === 0 ? (
        <EmptyState
          title="No permits yet"
          action={
            <Button asChild size="tap" className="w-full" data-testid="button-add-first-permit">
              <Link href="/new-permit">Add a permit</Link>
            </Button>
          }
        >
          Add each town you sell in. You get a checklist for every one.
        </EmptyState>
      ) : (
        <>
          <div className="space-y-6">
            {sorted.map(([townId, townPermits]) => {
              const town = townsById.get(townId);
              const totals = townPermits.reduce(
                (sum, permit) => {
                  const { done, total } = checklistProgress(permit, town);
                  return { done: sum.done + done, total: sum.total + total };
                },
                { done: 0, total: 0 },
              );
              return (
                <section key={townId} aria-labelledby={`town-${townId}`} className="rounded-2xl border bg-card p-4" data-testid={`town-group-${town?.townName ?? "none"}`}>
                  <h2 id={`town-${townId}`} className="text-xl font-bold">{town?.townName ?? "Town not set"}</h2>
                  <div className="mt-3">
                    <ProgressBar done={totals.done} total={totals.total} label={`Checklist for ${town?.townName ?? "this town"}`} />
                  </div>
                  <div className="mt-3">
                    <TownStatus town={town} compact />
                  </div>
                  <ul className="mt-3 divide-y">
                    {townPermits.map((permit) => {
                      const { done, total } = checklistProgress(permit, town);
                      const status = effectiveStatus(permit);
                      const days = daysUntil(permit.expiryDate);
                      return (
                        <li key={permit.id}>
                          <Link href={`/permits/${permit.id}`} className="flex min-h-16 items-center justify-between gap-3 py-3" data-testid={`permit-row-${permit.id}`}>
                            <span>
                              <span className="block font-bold">{PERMIT_KIND_LABEL[permit.permitType as PermitKind]}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-2">
                                <StatusPill status={status} />
                                <span className="text-sm text-muted-foreground">
                                  {days !== null && (status === "approved" || status === "expired") ? dueText(days) : `${done} of ${total} ticked`}
                                </span>
                              </span>
                            </span>
                            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
          <Button asChild size="tap" variant="outline" className="mt-6 w-full bg-card" data-testid="button-add-permit">
            <Link href="/new-permit">
              <Plus className="h-5 w-5" aria-hidden="true" />
              Add another permit
            </Link>
          </Button>
        </>
      )}
    </AppShell>
  );
}
