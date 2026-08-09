/**
 * Constants transcribed from capture_app_spec.md §2. The importer
 * (`alpr/data_sources/captures.py`) is the authority — these must match it.
 */

export const SCHEMA = 1 as const;

/** §2.4 — plate format, enforced only for `particular`. */
export const PLATE_RE = /^[A-Z]{3}[0-9]{3}$/;
/** Positions 1-3 must be letters, 4-6 digits. Used for live per-character validation. */
export const PLATE_MAX_LEN = 6;

export const KINDS = ['testset', 'close_ups'] as const;
export type Kind = (typeof KINDS)[number];

export const PLATE_TYPES = [
  'particular',
  'publico',
  'moto',
  'diplomatic',
  'official',
  'trailer',
  'temporary',
  'non_plate',
  'unknown',
] as const;
export type PlateType = (typeof PLATE_TYPES)[number];

/** Shown as chips on the label screen; the rest live behind "other…". */
export const PRIMARY_PLATE_TYPES: PlateType[] = ['particular', 'publico', 'moto', 'non_plate'];
export const OTHER_PLATE_TYPES: PlateType[] = [
  'diplomatic',
  'official',
  'trailer',
  'temporary',
  'unknown',
];

/** §8 — "negatives" for the ≥40 target. */
export const NEGATIVE_TYPES: PlateType[] = ['publico', 'moto', 'non_plate'];

/** §2.5 — the complete tag vocabulary. Anything else is rejected on import. */
export const STICKY_TAGS = ['night', 'flash'] as const;
export const PHOTO_TAGS = ['yaw_high', 'frame', 'bolt', 'dirt', 'wet'] as const;
export const ALL_TAGS = [...STICKY_TAGS, ...PHOTO_TAGS] as const;
export type Tag = (typeof ALL_TAGS)[number];

export const TAG_LABEL: Record<Tag, string> = {
  night: '🌙 night',
  flash: '⚡ flash',
  yaw_high: 'yaw > 10°',
  frame: 'frame',
  bolt: 'bolt',
  dirt: 'dirt',
  wet: 'wet',
};

/** §2.6 */
export const CONSENT_VALUES = [
  'visitor-signage',
  'resident-signed',
  'owner-verbal',
  'own-vehicle',
] as const;
export type Consent = (typeof CONSENT_VALUES)[number];

export const CONSENT_HINT: Record<Consent, string> = {
  'visitor-signage': 'Public / semi-public parking, no identifiable owner',
  'resident-signed': 'Resident owner, written permission',
  'owner-verbal': 'Verbal permission only — flag before publishing',
  'own-vehicle': 'Your own car',
};

/** §5 — per-character coverage targets, one tally per kind. */
export const CHAR_TARGET: Record<Kind, number> = { testset: 5, close_ups: 2 };

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const DIGITS = '0123456789'.split('');
export const CHARSET = [...LETTERS, ...DIGITS];

/** §8 — shoot-level goals shown on the session and coverage screens. */
export const GOALS = {
  testsetTotal: 240,
  particular: 200,
  negatives: 40,
  closeUps: 20,
  nightShare: 0.15,
  yawShare: 0.25,
  flashShareOfNight: 0.15,
};

/** §3.2 — advisory framing box, Colombian plate aspect ratio. */
export const PLATE_ASPECT = 2.06;

/**
 * Two phones shooting the same session would both start their §2.2 sequence at
 * 1 and produce colliding filenames — and a filename collision silently loses an
 * image when the folders are merged.
 *
 * Each phone claims a slot, and the slot reserves a disjoint block of the
 * sequence space. The filename format is untouched; only the starting number
 * changes. `seq` stays four digits as long as slots × block ≤ 9999, which the
 * ~260-photo plan is nowhere near.
 */
export const DEVICE_SLOTS = [1, 2, 3, 4] as const;
export const SEQ_BLOCK = 2000;

export const KIND_LABEL: Record<Kind, string> = {
  testset: 'TESTSET',
  close_ups: 'close-up',
};
