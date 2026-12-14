/**
 * Level curve from PLAN.md (M7): advancing from level `n` costs `100 * n^1.5` XP.
 * Everyone starts at level 1 with 0 XP. Pure functions, shared by the Home XP
 * bar (M4) and the XP awards (M7).
 */

export const XP_BASE = 100;
/** Safety cap so a corrupt XP value cannot loop for long. */
const MAX_LEVEL = 999;

/** XP needed to go from `level` to `level + 1`. */
export function xpToAdvance(level: number): number {
  return Math.round(XP_BASE * Math.pow(Math.max(1, level), 1.5));
}

export interface LevelProgress {
  level: number;
  /** XP earned since reaching `level`. */
  xpIntoLevel: number;
  /** XP the whole of `level` costs, i.e. the bar's full width. */
  xpForNext: number;
  /** 0 to 1, how full the bar is. */
  fraction: number;
}

export function levelProgress(totalXp: number): LevelProgress {
  let remaining = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;
  let level = 1;
  while (level < MAX_LEVEL && remaining >= xpToAdvance(level)) {
    remaining -= xpToAdvance(level);
    level += 1;
  }
  const xpForNext = xpToAdvance(level);
  return { level, xpIntoLevel: remaining, xpForNext, fraction: remaining / xpForNext };
}
