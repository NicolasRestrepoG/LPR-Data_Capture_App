import {
  CHARSET,
  CHAR_TARGET,
  GOALS,
  Kind,
  NEGATIVE_TYPES,
  Tag,
} from '../spec';
import { CaptureRecord } from '../types';

export type CharCounts = Record<string, number>;

export type Coverage = {
  counts: Record<Kind, CharCounts>;
  /** Characters still short of target, worst first. `[['Q', 3], …]` = three more Qs needed. */
  missing: Record<Kind, [string, number][]>;
};

const emptyCounts = (): CharCounts => Object.fromEntries(CHARSET.map((c) => [c, 0]));

/**
 * §5 — count characters only from `particular` records that carry a plate.
 * Two independent tallies, one per kind.
 */
export function computeCoverage(records: CaptureRecord[]): Coverage {
  const counts: Record<Kind, CharCounts> = {
    testset: emptyCounts(),
    close_ups: emptyCounts(),
  };

  for (const rec of records) {
    if (rec.deleted) continue;
    if (rec.plate_type !== 'particular') continue;
    if (!rec.plate || !rec.kind) continue;
    const tally = counts[rec.kind];
    if (!tally) continue;
    for (const ch of rec.plate.toUpperCase()) {
      if (ch in tally) tally[ch] += 1;
    }
  }

  const missing = {} as Record<Kind, [string, number][]>;
  for (const kind of ['testset', 'close_ups'] as Kind[]) {
    missing[kind] = CHARSET.map((ch) => [ch, CHAR_TARGET[kind] - counts[kind][ch]] as [string, number])
      .filter(([, short]) => short > 0)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }

  return { counts, missing };
}

export type SliceStats = {
  total: number;
  particular: number;
  negatives: number;
  night: number;
  nightShare: number;
  yawHigh: number;
  yawShare: number;
  flashNight: number;
  flashShareOfNight: number;
  unlabelled: number;
};

const hasTag = (rec: CaptureRecord, tag: Tag) => (rec.tags ?? []).includes(tag);

/** Slice percentages for the coverage screen, computed over one kind. */
export function computeSlices(records: CaptureRecord[], kind: Kind): SliceStats {
  const rows = records.filter((r) => !r.deleted && r.kind === kind);
  const total = rows.length;
  const night = rows.filter((r) => hasTag(r, 'night')).length;
  const yawHigh = rows.filter((r) => hasTag(r, 'yaw_high')).length;
  const flashNight = rows.filter((r) => hasTag(r, 'night') && hasTag(r, 'flash')).length;

  return {
    total,
    particular: rows.filter((r) => r.plate_type === 'particular').length,
    negatives: rows.filter((r) => r.plate_type && NEGATIVE_TYPES.includes(r.plate_type)).length,
    night,
    nightShare: total ? night / total : 0,
    yawHigh,
    yawShare: total ? yawHigh / total : 0,
    flashNight,
    flashShareOfNight: night ? flashNight / night : 0,
    unlabelled: rows.filter((r) => needsAttention(r)).length,
  };
}

/** §3.5 — "unreadable / needs attention" filter. */
export function needsAttention(rec: CaptureRecord): boolean {
  if (rec.deleted) return false;
  if (!rec.plate_type || rec.plate_type === 'unknown') return true;
  if (rec.plate_type === 'particular') return !rec.plate || !/^[A-Z]{3}[0-9]{3}$/.test(rec.plate);
  return false;
}
