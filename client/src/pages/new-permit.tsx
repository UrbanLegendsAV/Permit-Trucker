import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { EmptyState, ErrorBlock, Field, InlineError, LoadingBlock, inputClass } from "@/components/app/states";
import { TownStatus } from "@/components/app/town-status";
import { apiRequest, errorMessage, queryClient } from "@/lib/queryClient";
import { usePermitData } from "@/hooks/use-permit-data";
import { PERMIT_KIND_HELP, PERMIT_KIND_LABEL, isPlausibleDate, type PermitKind, type TownInfo } from "@/lib/permit-helpers";
import { cn } from "@/lib/utils";
import type { Permit } from "@shared/schema";

const KINDS: PermitKind[] = ["yearly", "seasonal", "temporary"];

export default function NewPermitPage() {
  const [, navigate] = useLocation();
  const { profiles, towns, isLoading, error, refetch } = usePermitData();
  const [search, setSearch] = useState("");
  const [town, setTown] = useState<TownInfo | null>(null);
  const [kind, setKind] = useState<PermitKind | "">("");
  const [profileId, setProfileId] = useState("");
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [localError, setLocalError] = useState("");

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    const sorted = [...towns].sort((a, b) => a.townName.localeCompare(b.townName));
    return term ? sorted.filter((t) => t.townName.toLowerCase().includes(term)) : sorted;
  }, [towns, search]);

  const create = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/permits", {
        townId: town?.id,
        permitType: kind,
        profileId: profileId || profiles[0]?.id || null,
        eventName: kind === "temporary" && eventName.trim() ? eventName.trim() : null,
        eventDate: kind === "temporary" && eventDate ? eventDate : null,
      });
      return (await res.json()) as Permit;
    },
    onSuccess: async (permit) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
      navigate(`/permits/${permit.id}`);
    },
  });

  if (isLoading) {
    return (
      <AppShell title="Add a permit">
        <LoadingBlock label="Loading towns" />
      </AppShell>
    );
  }
  if (error) {
    return (
      <AppShell title="Add a permit">
        <ErrorBlock error={error} onRetry={refetch} />
      </AppShell>
    );
  }
  if (profiles.length === 0) {
    return (
      <AppShell title="Add a permit">
        <EmptyState
          title="First, add your truck or trailer"
          action={
            <Button asChild size="tap" className="w-full" data-testid="button-add-vehicle-first">
              <Link href="/onboarding">Add my truck or trailer</Link>
            </Button>
          }
        >
          A permit belongs to a truck or trailer, so we need that first.
        </EmptyState>
      </AppShell>
    );
  }

  if (!town) {
    return (
      <AppShell title="Which town?">
        <p className="-mt-2 mb-4 text-muted-foreground" data-testid="text-step">Step 1 of 2. Connecticut towns only for now.</p>
        <label htmlFor="town-search" className="block font-bold">Search for a town</label>
        <div className="relative mt-1.5">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <input id="town-search" type="search" className={cn(inputClass, "pl-10")} placeholder="Start typing a town name" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-town-search" />
        </div>
        <p className="sr-only" role="status">{matches.length} towns found</p>
        {matches.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No town with that name">Check the spelling. We only list towns in Connecticut right now.</EmptyState>
          </div>
        ) : (
          <ul className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
            {matches.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => setTown(t)} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left" data-testid={`town-option-${t.townName}`}>
                  <span>
                    <span className="block font-bold">{t.townName}</span>
                    <span className="block text-sm text-muted-foreground">{t.county} County</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </AppShell>
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError("");
    if (!kind) return setLocalError("Choose the kind of permit.");
    if (kind === "temporary" && eventDate && !isPlausibleDate(eventDate)) return setLocalError("Check the event date. The year does not look right.");
    create.mutate();
  }

  return (
    <AppShell title={`${town.townName}: what kind of permit?`}>
      <p className="-mt-2 mb-4 text-muted-foreground" data-testid="text-step">
        Step 2 of 2.{" "}
        <button type="button" className="min-h-12 font-bold text-primary underline" onClick={() => setTown(null)} data-testid="button-change-town">
          Change town
        </button>
      </p>
      <TownStatus town={town} />
      <form onSubmit={submit} noValidate className="mt-5 space-y-6">
        <fieldset>
          <legend className="font-bold">Kind of permit</legend>
          <p className="text-sm text-muted-foreground">Not sure? Ask the town which one fits how you sell.</p>
          <div className="mt-2 space-y-3">
            {KINDS.map((k) => (
              <label
                key={k}
                className={cn(
                  "flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 bg-card p-4",
                  "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                  kind === k ? "border-primary bg-primary/5" : "border-border",
                )}
                data-testid={`option-kind-${k}`}
              >
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="h-5 w-5 accent-[hsl(var(--primary))]" />
                <span>
                  <span className="block font-bold">{PERMIT_KIND_LABEL[k]}</span>
                  <span className="block text-sm text-muted-foreground">{PERMIT_KIND_HELP[k]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {kind === "temporary" && (
          <>
            <Field label="Event name (optional)" htmlFor="eventName">
              <input id="eventName" className={inputClass} maxLength={200} value={eventName} onChange={(e) => setEventName(e.target.value)} data-testid="input-event-name" />
            </Field>
            <Field label="Event date (optional)" htmlFor="eventDate">
              <input id="eventDate" type="date" className={inputClass} value={eventDate} onChange={(e) => setEventDate(e.target.value)} data-testid="input-event-date" />
            </Field>
          </>
        )}

        {profiles.length > 1 && (
          <Field label="Which truck or trailer?" htmlFor="profileId">
            <select id="profileId" className={inputClass} value={profileId || profiles[0].id} onChange={(e) => setProfileId(e.target.value)} data-testid="select-vehicle">
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>{p.vehicleName || "Unnamed"}</option>
              ))}
            </select>
          </Field>
        )}

        <InlineError>{localError || (create.isError ? errorMessage(create.error) : "")}</InlineError>
        <Button type="submit" size="tap" className="w-full" disabled={create.isPending} data-testid="button-create-permit">
          {create.isPending ? "Saving…" : "Make my checklist"}
        </Button>
      </form>
    </AppShell>
  );
}
