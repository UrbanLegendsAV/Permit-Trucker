import type { Town } from "@shared/schema";

export interface TownVerification {
  /** True only when an admin recorded an official source link and the date it was checked. */
  verified: boolean;
  sourceUrl: string | null;
  checkedAt: string | null;
  note: string | null;
}

export function getTownVerification(town: Pick<Town, "officialSourceUrl" | "officialSourceCheckedAt" | "officialSourceNote">): TownVerification {
  const sourceUrl = town.officialSourceUrl?.trim() || null;
  const checkedAt = town.officialSourceCheckedAt ? new Date(town.officialSourceCheckedAt) : null;
  return {
    verified: Boolean(sourceUrl && checkedAt && !isNaN(checkedAt.getTime())),
    sourceUrl,
    checkedAt: checkedAt && !isNaN(checkedAt.getTime()) ? checkedAt.toISOString() : null,
    note: town.officialSourceNote?.trim() || null,
  };
}

const PLACEHOLDER_NOTE = "Verify requirements with health district";

/**
 * What the public API sends for a town. Internal crawler fields are left out, and a
 * `verification` block says whether the information has a recorded official source.
 */
export function withVerification<T extends Town>(town: T) {
  const {
    coverageEvidence: _evidence,
    coverageNotes: _notes,
    coverageSourceUrls: _urls,
    coverageAttempts: _attempts,
    coverageConfidence: _confidence,
    ...rest
  } = town;
  const notes = (town.requirementsJson as { notes?: string[] } | null)?.notes ?? [];
  // Towns created by the bulk list all share the same stand-in fee and document flags.
  // They are not researched, so the app must not show them as this town's rules.
  const placeholderData = notes.includes(PLACEHOLDER_NOTE);
  return { ...rest, placeholderData, verification: getTownVerification(town) };
}

export type TownWithVerification = ReturnType<typeof withVerification>;
