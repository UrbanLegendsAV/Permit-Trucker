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
  return { ...rest, verification: getTownVerification(town) };
}

export type TownWithVerification = ReturnType<typeof withVerification>;
