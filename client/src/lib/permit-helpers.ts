import type { Permit, Profile } from "@shared/schema";

export interface TownInfo {
  id: string;
  townName: string;
  county: string;
  state: string;
  permitTypes: string[] | null;
  portalUrl: string | null;
  healthDistrictName: string | null;
  requirementsJson: {
    coi?: boolean;
    background?: boolean;
    healthInspection?: boolean;
    fireInspection?: boolean;
    vehicleInspection?: boolean;
    commissaryLetter?: boolean;
    menuRequired?: boolean;
    fees?: { yearly?: number; temporary?: number; seasonal?: number };
    notes?: string[];
  } | null;
  /** True when this town only has stand-in values, not researched ones. */
  placeholderData: boolean;
  verification: { verified: boolean; sourceUrl: string | null; checkedAt: string | null; note: string | null };
}

export type PermitKind = "yearly" | "temporary" | "seasonal";

export const PERMIT_KIND_LABEL: Record<PermitKind, string> = {
  yearly: "Yearly permit",
  seasonal: "Seasonal permit",
  temporary: "One-time event permit",
};

export const PERMIT_KIND_HELP: Record<PermitKind, string> = {
  yearly: "You sell in this town through the year.",
  seasonal: "You sell in this town for part of the year.",
  temporary: "A fair, festival or other single event.",
};

export type PermitStatus = "draft" | "pending" | "approved" | "expired" | "rejected";

export const STATUS_LABEL: Record<PermitStatus, string> = {
  draft: "Not sent yet",
  pending: "Sent, waiting to hear back",
  approved: "Approved",
  expired: "Expired",
  rejected: "Turned down",
};

export interface ChecklistItem {
  key: string;
  label: string;
  help: string;
}

/**
 * Names and a plain description of what each item usually is. No amounts, no rules and
 * no statement of who requires or carries it out: those come from the town.
 */
const ALL_ITEMS: Record<string, ChecklistItem> = {
  coi: { key: "coi", label: "Proof of insurance", help: "The town may ask for a certificate from your insurance company." },
  healthInspection: { key: "healthInspection", label: "Health inspection", help: "The town may ask for a health inspection of your truck or trailer. Ask who does it." },
  fireInspection: { key: "fireInspection", label: "Fire inspection", help: "The town may ask for a check of your cooking and fire safety equipment. Ask who does it." },
  vehicleInspection: { key: "vehicleInspection", label: "Vehicle inspection", help: "The town may ask for a check of the vehicle itself." },
  commissaryLetter: { key: "commissaryLetter", label: "Commissary letter", help: "The town may ask for a signed letter from the kitchen where you prep and clean." },
  menuRequired: { key: "menuRequired", label: "Your menu", help: "The town may ask for a list of what you plan to sell." },
  background: { key: "background", label: "Background check", help: "The town may ask for a background check. Ask who it covers." },
};

const GENERAL_ORDER = ["coi", "healthInspection", "fireInspection", "commissaryLetter", "menuRequired"];
const FULL_ORDER = ["coi", "healthInspection", "fireInspection", "vehicleInspection", "commissaryLetter", "menuRequired", "background"];

/** True when the list comes from this town's stored record rather than the general list. */
export function hasTownList(town: TownInfo | undefined | null): boolean {
  return Boolean(town && town.requirementsJson && !town.placeholderData);
}

export function checklistFor(town: TownInfo | undefined | null): ChecklistItem[] {
  if (town && hasTownList(town)) {
    const req = town.requirementsJson as Record<string, unknown>;
    const items = FULL_ORDER.filter((key) => req[key] === true).map((key) => ALL_ITEMS[key]);
    if (items.length > 0) return items;
  }
  return GENERAL_ORDER.map((key) => ALL_ITEMS[key]);
}

export function checklistProgress(permit: Permit, town: TownInfo | undefined | null) {
  const items = checklistFor(town);
  const done = items.filter((item) => permit.checklistProgress?.[item.key]).length;
  return { done, total: items.length, items };
}

export function feeFor(town: TownInfo | undefined | null, kind: PermitKind): number | null {
  if (!town || town.placeholderData) return null;
  const fee = town.requirementsJson?.fees?.[kind];
  return typeof fee === "number" ? fee : null;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * A permit's end date is a calendar day (the one printed on the permit), stored as
 * midnight UTC of that day. "Today" is the calendar day on the person's phone. Both are
 * compared as plain days so the answer is the same in every time zone: a permit that
 * ends today says "today", wherever the phone is.
 */
export function daysUntil(date: string | Date | null | undefined, now: Date = new Date()): number | null {
  if (!date) return null;
  const then = new Date(date);
  if (isNaN(then.getTime())) return null;
  const thenDay = Date.UTC(then.getUTCFullYear(), then.getUTCMonth(), then.getUTCDate());
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((thenDay - today) / DAY);
}

/**
 * True for a complete yyyy-mm-dd date in a sensible year. While someone types a year on
 * a keyboard the browser reports half-typed years such as 0002; those must not be saved.
 */
export function isPlausibleDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  return year >= 2000 && year <= 2100 && !isNaN(new Date(`${value}T00:00:00Z`).getTime());
}

/** Today's calendar day on this device, as yyyy-mm-dd. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** yyyy-mm-dd for a date input. */
export function toDateInput(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** A permit counts as expired when marked so, or when its end date has passed. */
export function effectiveStatus(permit: Permit): PermitStatus {
  const status = (permit.status ?? "draft") as PermitStatus;
  const days = daysUntil(permit.expiryDate);
  if (status === "approved" && days !== null && days < 0) return "expired";
  return status;
}

export function dueText(days: number): string {
  if (days < 0) return days === -1 ? "Ran out yesterday" : `Ran out ${-days} days ago`;
  if (days === 0) return "Runs out today";
  if (days === 1) return "Runs out tomorrow";
  return `Runs out in ${days} days`;
}

/** How far ahead "due soon" looks. This is an app setting, not a town rule. */
export const DUE_SOON_DAYS = 60;

export interface NextStep {
  title: string;
  detail: string;
  action: string;
  href: string;
  tone: "action" | "urgent" | "calm";
}

export function nextStep(profiles: Profile[], permits: Permit[], townsById: Map<string, TownInfo>): NextStep {
  if (profiles.length === 0) {
    return {
      title: "Tell us about your truck or trailer",
      detail: "It takes about a minute. Then we can build your permit checklist.",
      action: "Add my truck or trailer",
      href: "/onboarding",
      tone: "action",
    };
  }
  if (permits.length === 0) {
    return {
      title: "Add the first town you want to sell in",
      detail: "Pick a town and we will make a checklist for it.",
      action: "Add a permit",
      href: "/new-permit",
      tone: "action",
    };
  }
  const name = (p: Permit) => (p.townId && townsById.get(p.townId)?.townName) || "your town";

  const withDays = permits
    .map((p) => ({ p, days: daysUntil(p.expiryDate), status: effectiveStatus(p) }))
    .filter((x) => x.days !== null && (x.status === "approved" || x.status === "expired"))
    .sort((a, b) => (a.days as number) - (b.days as number));
  const urgent = withDays.find((x) => (x.days as number) <= 30);
  if (urgent) {
    const days = urgent.days as number;
    return {
      title: days < 0 ? `Your ${name(urgent.p)} permit has run out` : `Renew your ${name(urgent.p)} permit`,
      detail: `${dueText(days)}. Contact the town to renew it.`,
      action: "Open this permit",
      href: `/permits/${urgent.p.id}`,
      tone: "urgent",
    };
  }

  const drafts = permits.filter((p) => effectiveStatus(p) === "draft");
  for (const p of drafts) {
    const town = p.townId ? townsById.get(p.townId) : undefined;
    const { done, total } = checklistProgress(p, town);
    if (done < total) {
      const left = total - done;
      return {
        title: `Get your paperwork ready for ${name(p)}`,
        detail: `${left} ${left === 1 ? "item" : "items"} left on your checklist.`,
        action: "Open my checklist",
        href: `/permits/${p.id}`,
        tone: "action",
      };
    }
  }
  if (drafts.length > 0) {
    const p = drafts[0];
    return {
      title: `Send your application to ${name(p)}`,
      detail: "Everything on your checklist is ticked. Send it to the town, then mark it as sent here.",
      action: "Open this permit",
      href: `/permits/${p.id}`,
      tone: "action",
    };
  }

  const noDate = permits.find((p) => effectiveStatus(p) === "approved" && !p.expiryDate);
  if (noDate) {
    return {
      title: `Add the end date for your ${name(noDate)} permit`,
      detail: "It is printed on the permit. With the date saved, this page shows you when it is time to renew.",
      action: "Add the date",
      href: `/permits/${noDate.id}`,
      tone: "action",
    };
  }

  const waiting = permits.find((p) => effectiveStatus(p) === "pending");
  if (waiting) {
    return {
      title: `Waiting to hear back from ${name(waiting)}`,
      detail: "Nothing to do right now. When the town answers, mark the permit as approved or turned down.",
      action: "Open this permit",
      href: `/permits/${waiting.id}`,
      tone: "calm",
    };
  }

  const rejected = permits.find((p) => effectiveStatus(p) === "rejected");
  if (rejected) {
    return {
      title: `Your ${name(rejected)} application was turned down`,
      detail: "Ask the town what was missing, then update your checklist.",
      action: "Open this permit",
      href: `/permits/${rejected.id}`,
      tone: "action",
    };
  }

  return {
    title: "You are all set for now",
    detail: "Nothing needs your attention. Selling in another town? Add it here.",
    action: "Add another town",
    href: "/new-permit",
    tone: "calm",
  };
}
