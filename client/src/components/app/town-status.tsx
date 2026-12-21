import { AlertTriangle, BadgeCheck, ExternalLink } from "lucide-react";
import { formatDate, type TownInfo } from "@/lib/permit-helpers";

export const NOT_VERIFIED_TEXT = "Not yet verified — confirm with the town";

/**
 * Says whether this town's information has been checked against an official source.
 * Checked: shows the source link and the date. Not checked: a clear warning.
 */
export function TownStatus({ town, compact = false }: { town: TownInfo | undefined | null; compact?: boolean }) {
  const v = town?.verification;
  if (v?.verified && v.sourceUrl) {
    return (
      <div className="rounded-lg border border-success/40 bg-success-soft p-3 text-sm" data-testid="town-status-verified">
        <p className="flex items-center gap-2 font-bold text-success">
          <BadgeCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          Checked against the official source
        </p>
        <p className="mt-1 text-foreground">
          Last checked <span data-testid="text-last-checked">{formatDate(v.checkedAt)}</span>.
          {v.note ? ` ${v.note}` : ""}
        </p>
        <a
          href={v.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-12 items-center gap-1 font-bold text-primary underline"
          data-testid="link-official-source"
        >
          Open the official source
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-warn-strong" data-testid="town-status-unverified">
      <p className="flex items-start gap-2 font-bold">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        {NOT_VERIFIED_TEXT}
      </p>
      {!compact && (
        <p className="mt-1">
          We have not checked this town's rules against its official website yet. Use this as a starting list and ask the
          town what they need, what it costs and when it is due.
        </p>
      )}
    </div>
  );
}
