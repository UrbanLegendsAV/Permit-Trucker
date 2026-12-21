import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AppShell } from "@/components/app/shell";
import { Card, ErrorBlock, Field, InlineError, LoadingBlock, inputClass } from "@/components/app/states";
import { ProgressBar, StatusPill } from "@/components/app/permit-bits";
import { TownStatus } from "@/components/app/town-status";
import { ApiError, apiRequest, errorMessage, queryClient } from "@/lib/queryClient";
import { usePermitData } from "@/hooks/use-permit-data";
import {
  PERMIT_KIND_LABEL,
  checklistProgress,
  daysUntil,
  dueText,
  effectiveStatus,
  feeFor,
  formatDate,
  hasTownList,
  isPlausibleDate,
  localToday,
  toDateInput,
  type PermitKind,
} from "@/lib/permit-helpers";
import { cn } from "@/lib/utils";
import type { Permit } from "@shared/schema";

export default function PermitDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { townsById, profiles, isLoading: dataLoading } = usePermitData();
  const permitQuery = useQuery<Permit>({ queryKey: ["/api/permits", id] });
  const permit = permitQuery.data;
  const [notes, setNotes] = useState("");
  const [savedNote, setSavedNote] = useState(false);
  // Ticks are kept on the page so quick taps never wait on, or get undone by, the server's answers.
  const [ticks, setTicks] = useState<Record<string, boolean> | null>(null);
  // What is in the end-date box while the person is still typing or picking.
  const [expiryInput, setExpiryInput] = useState<string | null>(null);

  useEffect(() => {
    if (permit) setNotes(permit.notes ?? "");
  }, [permit?.id]);

  const update = useMutation({
    mutationFn: async (changes: Record<string, unknown>) => {
      const res = await apiRequest("PATCH", `/api/permits/${id}`, changes);
      return (await res.json()) as Permit;
    },
    onError: () => {
      setTicks(null);
      setExpiryInput(null);
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(["/api/permits", id], saved);
      queryClient.invalidateQueries({ queryKey: ["/api/permits"], exact: true });
    },
  });

  const remove = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/permits/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/permits"], exact: true });
      navigate("/permits");
    },
  });

  if (permitQuery.isLoading || dataLoading) {
    return (
      <AppShell back="/permits">
        <LoadingBlock label="Loading this permit" />
      </AppShell>
    );
  }
  if (permitQuery.error || !permit) {
    const missing = permitQuery.error instanceof ApiError && [403, 404].includes(permitQuery.error.status);
    return (
      <AppShell back="/permits" title={missing ? "We could not find that permit" : "Permit"}>
        {missing ? (
          <>
            <p className="text-muted-foreground">It may have been deleted.</p>
            <Button asChild size="tap" className="mt-4 w-full">
              <Link href="/permits">See my permits</Link>
            </Button>
          </>
        ) : (
          <ErrorBlock error={permitQuery.error} onRetry={() => permitQuery.refetch()} />
        )}
      </AppShell>
    );
  }

  const town = permit.townId ? townsById.get(permit.townId) : undefined;
  const kind = permit.permitType as PermitKind;
  const status = effectiveStatus(permit);
  const current = ticks ?? permit.checklistProgress ?? {};
  const { done, total, items } = checklistProgress({ ...permit, checklistProgress: current }, town);
  const fee = feeFor(town, kind);
  const verified = Boolean(town?.verification.verified);
  const townList = hasTownList(town);
  const vehicle = profiles.find((p) => p.id === permit.profileId);
  const days = daysUntil(permit.expiryDate);
  const today = localToday();

  function toggle(key: string) {
    const next = { ...current, [key]: !current[key] };
    setTicks(next);
    update.mutate({ checklistProgress: next });
  }

  return (
    <AppShell back="/permits">
      <h1 className="text-2xl font-bold leading-tight" data-testid="text-permit-title">
        {town?.townName ?? "Permit"}: {PERMIT_KIND_LABEL[kind]}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {vehicle?.vehicleName ? `For ${vehicle.vehicleName}` : ""}
        {permit.eventName ? ` · ${permit.eventName}` : ""}
        {permit.eventDate ? ` · ${formatDate(permit.eventDate)}` : ""}
      </p>
      <div className="mt-3">
        <StatusPill status={status} />
      </div>

      <div className="mt-4">
        <TownStatus town={town} />
      </div>

      {update.isError && (
        <div className="mt-4">
          <InlineError>{errorMessage(update.error)}</InlineError>
        </div>
      )}

      <section aria-labelledby="checklist-title" className="mt-6">
        <h2 id="checklist-title" className="text-lg font-bold">
          {!townList ? "Paperwork towns commonly ask for" : verified ? "What this town asks for" : "What we have listed for this town"}
        </h2>
        {(!verified || !townList) && (
          <p className="mt-1 text-sm text-muted-foreground" data-testid="text-checklist-caveat">
            {townList
              ? "This list has not been checked against the town's official website. The town may ask for more, or less."
              : "We do not have this town's own list yet. This is a general starting list. Ask the town for theirs."}
          </p>
        )}
        <Card className="mt-3">
          <ProgressBar done={done} total={total} label="Your checklist" />
          <ul className="mt-3 divide-y">
            {items.map((item) => {
              const checked = Boolean(current[item.key]);
              return (
                <li key={item.key}>
                  <label className="flex min-h-16 cursor-pointer items-start gap-3 py-3" data-testid={`check-${item.key}`}>
                    <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
                      <input type="checkbox" className="peer absolute inset-0 h-7 w-7 cursor-pointer appearance-none rounded-md border-2 border-input bg-card checked:border-success checked:bg-success" checked={checked} onChange={() => toggle(item.key)} />
                      <Check className="pointer-events-none relative hidden h-5 w-5 text-white peer-checked:block" aria-hidden="true" strokeWidth={3} />
                    </span>
                    <span>
                      <span className={cn("block font-bold", checked && "text-muted-foreground line-through")}>{item.label}</span>
                      <span className="block text-sm text-muted-foreground">{item.help}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      <section aria-labelledby="town-title" className="mt-6">
        <h2 id="town-title" className="text-lg font-bold">Where to ask</h2>
        <Card className="mt-3 space-y-3">
          {town?.healthDistrictName && (
            <p>
              <span className="block text-sm text-muted-foreground">Health department {verified ? "" : "(unconfirmed)"}</span>
              <span className="font-bold">{town.healthDistrictName}</span>
            </p>
          )}
          {fee !== null && (
            <p data-testid="text-fee">
              <span className="block text-sm text-muted-foreground">Fee {verified ? "" : "we have listed (unconfirmed)"}</span>
              <span className="font-bold">${fee}</span>
              {!verified && <span className="block text-sm text-warn-strong">Ask the town for the exact amount before you pay.</span>}
            </p>
          )}
          {town?.portalUrl ? (
            <a href={town.portalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1 font-bold text-primary underline" data-testid="link-town-website">
              Open the website we have for this town{verified ? "" : " (unconfirmed)"}
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <p className="text-muted-foreground">We do not have a website for this town yet. Call the town hall and ask who handles food truck permits.</p>
          )}
        </Card>
      </section>

      <section aria-labelledby="status-title" className="mt-6">
        <h2 id="status-title" className="text-lg font-bold">Where is this permit now?</h2>
        <Card className="mt-3 space-y-4">
          {status === "draft" && (
            <>
              <p>When you have sent your application to the town, mark it here.</p>
              <Button size="tap" className="w-full" disabled={update.isPending} onClick={() => update.mutate({ status: "pending", appliedDate: today })} data-testid="button-mark-sent">
                I sent my application
              </Button>
              <Button size="tap" variant="outline" className="w-full" disabled={update.isPending} onClick={() => update.mutate({ status: "approved" })} data-testid="button-already-have">
                I already have this permit
              </Button>
            </>
          )}
          {status === "pending" && (
            <>
              <p data-testid="text-sent-on">{permit.appliedDate ? `Sent on ${formatDate(permit.appliedDate)}.` : "Sent."} Mark it when the town answers.</p>
              <Button size="tap" className="w-full" disabled={update.isPending} onClick={() => update.mutate({ status: "approved" })} data-testid="button-mark-approved">
                It was approved
              </Button>
              <Button size="tap" variant="outline" className="w-full" disabled={update.isPending} onClick={() => update.mutate({ status: "rejected" })} data-testid="button-mark-rejected">
                It was turned down
              </Button>
              <Button size="tap" variant="ghost" className="w-full text-primary underline" disabled={update.isPending} onClick={() => update.mutate({ status: "draft", appliedDate: null })} data-testid="button-mark-not-sent">
                I have not sent it yet
              </Button>
            </>
          )}
          {(status === "approved" || status === "expired") && (
            <>
              <Field label="When does this permit run out?" htmlFor="expiryDate" hint="The end date printed on your permit.">
                <input
                  id="expiryDate"
                  type="date"
                  aria-describedby="expiryDate-hint"
                  className={inputClass}
                  min="2000-01-01"
                  max="2100-12-31"
                  value={expiryInput ?? toDateInput(permit.expiryDate)}
                  onChange={(e) => {
                    // Saved only once the date is complete. A half-typed year (0002) is kept
                    // in the box but never sent, and the box keeps its place while typing.
                    const value = e.target.value;
                    setExpiryInput(value);
                    if ((value === "" || isPlausibleDate(value)) && value !== toDateInput(permit.expiryDate)) {
                      update.mutate({ expiryDate: value || null, status: "approved" });
                    }
                  }}
                  onBlur={() => {
                    if (expiryInput !== null && expiryInput !== "" && !isPlausibleDate(expiryInput)) setExpiryInput(null);
                  }}
                  data-testid="input-expiry-date"
                />
              </Field>
              {days !== null && (
                <p className={cn("font-bold", days <= 30 ? "text-warn-strong" : "text-success")} role="status" data-testid="text-expiry-status">
                  {dueText(days)}.
                </p>
              )}
              <ConfirmButton
                trigger="Start a renewal"
                title="Start a renewal?"
                description="This clears the ticks and the end date so you can go through the checklist again."
                confirm="Start renewal"
                onConfirm={() => {
                  setTicks({});
                  setExpiryInput(null);
                  update.mutate({ status: "draft", checklistProgress: {}, appliedDate: null, expiryDate: null });
                }}
                testId="button-start-renewal"
              />
            </>
          )}
          {status === "rejected" && (
            <>
              <p>Ask the town what was missing. When you are ready, start again.</p>
              <Button size="tap" className="w-full" disabled={update.isPending} onClick={() => update.mutate({ status: "draft", appliedDate: null })} data-testid="button-try-again">
                Try again
              </Button>
            </>
          )}
        </Card>
      </section>

      <section aria-labelledby="notes-title" className="mt-6">
        <h2 id="notes-title" className="text-lg font-bold">
          <label htmlFor="notes">My notes</label>
        </h2>
        <p className="text-sm text-muted-foreground">Who you spoke to, what they asked for, what it cost.</p>
        <textarea
          id="notes"
          className={cn(inputClass, "mt-2 h-28 py-2")}
          maxLength={5000}
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSavedNote(false);
          }}
          data-testid="input-notes"
        />
        <div className="mt-2 flex items-center gap-3">
          <Button
            size="tap"
            variant="outline"
            className="bg-card"
            disabled={update.isPending || notes === (permit.notes ?? "")}
            onClick={() => update.mutate({ notes }, { onSuccess: () => setSavedNote(true) })}
            data-testid="button-save-notes"
          >
            Save notes
          </Button>
          {savedNote && <span role="status" className="font-medium text-success" data-testid="text-notes-saved">Saved</span>}
        </div>
      </section>

      <div className="mt-10">
        {remove.isError && <InlineError>{errorMessage(remove.error)}</InlineError>}
        <ConfirmButton
          trigger="Delete this permit"
          title="Delete this permit?"
          description="Your checklist and notes for it will be removed. This cannot be undone."
          confirm="Delete"
          destructive
          onConfirm={() => remove.mutate()}
          testId="button-delete-permit"
        />
      </div>
    </AppShell>
  );
}

function ConfirmButton(props: { trigger: string; title: string; description: string; confirm: string; destructive?: boolean; onConfirm: () => void; testId: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="tap" variant="outline" className={cn("w-full bg-card", props.destructive && "border-destructive/50 text-destructive")} data-testid={props.testId}>
          {props.trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-xl sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base text-foreground">{props.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="min-h-12 text-base">Cancel</AlertDialogCancel>
          <AlertDialogAction className={cn("min-h-12 text-base font-bold", props.destructive && "bg-destructive text-destructive-foreground")} onClick={props.onConfirm} data-testid={`${props.testId}-confirm`}>
            {props.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
