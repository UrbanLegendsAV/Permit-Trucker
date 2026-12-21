import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BadgeCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { Card, ErrorBlock, Field, InlineError, LoadingBlock, inputClass } from "@/components/app/states";
import { apiRequest, errorMessage, queryClient } from "@/lib/queryClient";
import { toDateInput, type TownInfo } from "@/lib/permit-helpers";
import { cn } from "@/lib/utils";

/** Staff screen: record where a town's permit information was checked, and when. */
export default function AdminSourcesPage() {
  const towns = useQuery<TownInfo[]>({ queryKey: ["/api/towns"] });
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<TownInfo | null>(null);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...(towns.data ?? [])]
      .sort((a, b) => a.townName.localeCompare(b.townName))
      .filter((t) => !term || t.townName.toLowerCase().includes(term));
  }, [towns.data, search]);
  const checked = (towns.data ?? []).filter((t) => t.verification.verified).length;

  if (selected) return <SourceForm town={selected} onDone={() => setSelected(null)} />;

  return (
    <AppShell title="Town sources" back="/account">
      <p className="-mt-2 mb-4 text-muted-foreground">
        A town shows as “not yet verified” to users until you record the official page you checked and the date.
        <span className="mt-1 block font-bold text-foreground" data-testid="text-checked-count">
          {checked} of {(towns.data ?? []).length} towns checked
        </span>
      </p>
      {towns.isLoading ? (
        <LoadingBlock label="Loading towns" />
      ) : towns.error ? (
        <ErrorBlock error={towns.error} onRetry={() => towns.refetch()} />
      ) : (
        <>
          <label htmlFor="source-search" className="block font-bold">Search for a town</label>
          <input id="source-search" type="search" className={cn(inputClass, "mt-1.5")} value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-source-search" />
          <ul className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
            {list.map((town) => (
              <li key={town.id}>
                <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left" onClick={() => setSelected(town)} data-testid={`source-town-${town.townName}`}>
                  <span>
                    <span className="block font-bold">{town.townName}</span>
                    <span className={cn("flex items-center gap-1 text-sm", town.verification.verified ? "text-success" : "text-warn-strong")}>
                      {town.verification.verified && <BadgeCheck className="h-4 w-4" aria-hidden="true" />}
                      {town.verification.verified ? "Checked" : "Not yet verified"}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}

function SourceForm({ town, onDone }: { town: TownInfo; onDone: () => void }) {
  const [url, setUrl] = useState(town.verification.sourceUrl ?? "");
  const [date, setDate] = useState(toDateInput(town.verification.checkedAt));
  const [note, setNote] = useState(town.verification.note ?? "");
  const [localError, setLocalError] = useState("");

  const save = useMutation({
    mutationFn: async (clear: boolean) => {
      await apiRequest("PATCH", `/api/admin/towns/${town.id}`, clear
        ? { officialSourceUrl: null, officialSourceCheckedAt: null, officialSourceNote: null }
        : { officialSourceUrl: url.trim(), officialSourceCheckedAt: date, officialSourceNote: note.trim() || null });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/towns"] });
      onDone();
    },
  });

  const req = town.requirementsJson;

  return (
    <AppShell title={`${town.townName}: official source`} hideNav>
      <button type="button" className="-mt-2 mb-3 min-h-12 font-bold text-primary underline" onClick={onDone} data-testid="button-back-to-towns">
        Back to all towns
      </button>
      <Card>
        <h2 className="font-bold">What the app has for this town</h2>
        {town.placeholderData ? (
          <p className="mt-1 text-warn-strong">Only stand-in values. No fee or document list is shown to users for this town.</p>
        ) : (
          <dl className="mt-2 space-y-1 text-sm">
            <div><dt className="inline font-bold">Fees: </dt><dd className="inline">{Object.entries(req?.fees ?? {}).map(([k, v]) => `${k} $${v}`).join(", ") || "none"}</dd></div>
            <div><dt className="inline font-bold">Website: </dt><dd className="inline break-all">{town.portalUrl ?? "none"}</dd></div>
            <div><dt className="inline font-bold">Health department: </dt><dd className="inline">{town.healthDistrictName ?? "none"}</dd></div>
          </dl>
        )}
        <p className="mt-2 text-sm text-muted-foreground">Check every value against the town's own page before you record a source. Correct wrong values in Staff tools first.</p>
      </Card>
      <form
        className="mt-5 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setLocalError("");
          if (!/^https?:\/\//i.test(url.trim())) return setLocalError("Paste the full link to the official page, starting with https://");
          if (!date) return setLocalError("Enter the date you checked it.");
          save.mutate(false);
        }}
      >
        <Field label="Link to the official page" htmlFor="sourceUrl" hint="The town's or health district's own website or document.">
          <input id="sourceUrl" type="url" inputMode="url" aria-describedby="sourceUrl-hint" className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} data-testid="input-source-url" />
        </Field>
        <Field label="Date you checked it" htmlFor="sourceDate">
          <input id="sourceDate" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-source-date" />
        </Field>
        <Field label="Note shown to users (optional)" htmlFor="sourceNote" hint="For example: which fee schedule you read.">
          <input id="sourceNote" aria-describedby="sourceNote-hint" maxLength={300} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-source-note" />
        </Field>
        <InlineError>{localError || (save.isError ? errorMessage(save.error) : "")}</InlineError>
        <Button type="submit" size="tap" className="w-full" disabled={save.isPending} data-testid="button-save-source">
          {save.isPending ? "Saving…" : "Save and mark as checked"}
        </Button>
        {town.verification.verified && (
          <Button type="button" size="tap" variant="outline" className="w-full bg-card text-destructive" disabled={save.isPending} onClick={() => save.mutate(true)} data-testid="button-clear-source">
            Remove the source (back to not verified)
          </Button>
        )}
      </form>
    </AppShell>
  );
}
