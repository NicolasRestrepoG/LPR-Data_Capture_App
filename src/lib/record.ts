/**
 * The output contract (§2.3/§2.4) in pure form — no native imports, so
 * `npm run selfcheck` can exercise it on a desktop before the shoot.
 */
import { SCHEMA } from '../spec';
import { CaptureRecord } from '../types';

/** Field order matches the §2.3 example. */
const FIELD_ORDER: (keyof CaptureRecord)[] = [
  'schema',
  'filename',
  'kind',
  'plate',
  'plate_type',
  'tags',
  'consent',
  'session',
  'captured_at',
  'image_width',
  'image_height',
  'device',
  'app_version',
  'note',
  'deleted',
];

/**
 * Undefined, null and empty-string values are omitted rather than emitted —
 * §2.4 allows omitting `plate`, and an empty string is not a valid value for
 * any other field.
 */
export function serializeRecord(rec: CaptureRecord): string {
  const out: Record<string, unknown> = {};
  for (const key of FIELD_ORDER) {
    const value = rec[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value === '') continue;
    out[key] = value;
  }
  out.schema = SCHEMA;
  return JSON.stringify(out);
}

export function parseJsonlText(text: string): {
  lines: CaptureRecord[];
  malformed: number;
  total: number;
} {
  const lines: CaptureRecord[] = [];
  let malformed = 0;
  let total = 0;

  for (const raw of text.split('\n')) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    total++;
    try {
      const parsed = JSON.parse(trimmed) as CaptureRecord;
      if (parsed && typeof parsed.filename === 'string') lines.push(parsed);
      else malformed++;
    } catch {
      malformed++;
    }
  }
  return { lines, malformed, total };
}

/**
 * §2.3 — last line wins. A later line replaces the earlier one wholesale, so
 * an edit form must re-emit every field it wants to keep.
 */
export function resolveRecords(lines: CaptureRecord[]): Map<string, CaptureRecord> {
  const byName = new Map<string, CaptureRecord>();
  for (const line of lines) byName.set(line.filename, line);
  return byName;
}

/** Resolved, tombstones removed, newest first. */
export function liveRecords(lines: CaptureRecord[]): CaptureRecord[] {
  return [...resolveRecords(lines).values()]
    .filter((r) => !r.deleted)
    .sort((a, b) => (a.filename < b.filename ? 1 : -1));
}
