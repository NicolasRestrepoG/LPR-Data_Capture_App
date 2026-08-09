import { KINDS, Kind, PLATE_RE, PLATE_TYPES, ALL_TAGS, CONSENT_VALUES } from '../spec';
import { listImageFilenames, readJsonl, resolveRecords } from './storage';

/**
 * §3.6 — report, never block. The importer runs the same checks and is the
 * authority; this exists so problems surface while you can still re-shoot.
 */
export type IntegrityIssue = {
  severity: 'error' | 'warn';
  label: string;
  detail: string;
  items: string[];
};

export type IntegrityReport = {
  imagesOnDisk: Record<Kind, number>;
  jsonlLines: number;
  liveRecords: number;
  tombstones: number;
  issues: IntegrityIssue[];
};

export function runIntegrityCheck(): IntegrityReport {
  const { lines, malformed, total } = readJsonl();
  const resolved = resolveRecords(lines);
  const live = [...resolved.values()].filter((r) => !r.deleted);

  const onDisk: Record<Kind, string[]> = { testset: [], close_ups: [] };
  for (const kind of KINDS) onDisk[kind] = listImageFilenames(kind);
  const diskIndex = new Map<string, Kind>();
  for (const kind of KINDS) for (const name of onDisk[kind]) diskIndex.set(name, kind);

  const issues: IntegrityIssue[] = [];
  const add = (severity: IntegrityIssue['severity'], label: string, detail: string, items: string[]) => {
    if (items.length) issues.push({ severity, label, detail, items });
  };

  if (malformed > 0) {
    issues.push({
      severity: 'error',
      label: 'Malformed JSONL lines',
      detail: `${malformed} line(s) could not be parsed.`,
      items: [],
    });
  }

  // Labels with no image, and images in the wrong directory for their `kind`.
  const labelsWithoutImage: string[] = [];
  const wrongDirectory: string[] = [];
  for (const rec of live) {
    const actualKind = diskIndex.get(rec.filename);
    if (!actualKind) labelsWithoutImage.push(rec.filename);
    else if (rec.kind && actualKind !== rec.kind) {
      wrongDirectory.push(`${rec.filename} (labelled ${rec.kind}, found in ${actualKind})`);
    }
  }
  add('error', 'Labels with no image', 'The JSONL references a file that is not on disk.', labelsWithoutImage);
  add('error', 'Image in the wrong folder', 'The `kind` field disagrees with the directory.', wrongDirectory);

  // Images with no label at all — an unlabelled capture, recoverable by hand.
  const unlabelled: string[] = [];
  for (const [name] of diskIndex) if (!resolved.has(name)) unlabelled.push(name);
  add('warn', 'Images with no label', 'Captured but never saved through the form.', unlabelled);

  // Tombstoned records whose image is still present — expected, per §2.3.
  const tombstoned = [...resolved.values()].filter((r) => r.deleted);

  // Field-level validation, mirroring §2.4.
  const badPlate: string[] = [];
  const badType: string[] = [];
  const badTag: string[] = [];
  const badConsent: string[] = [];
  const badTimestamp: string[] = [];
  const badDims: string[] = [];

  for (const rec of live) {
    if (rec.plate_type === 'particular' && !(rec.plate && PLATE_RE.test(rec.plate))) {
      badPlate.push(`${rec.filename} → ${rec.plate ?? '(none)'}`);
    }
    if (!rec.plate_type || !PLATE_TYPES.includes(rec.plate_type)) {
      badType.push(`${rec.filename} → ${rec.plate_type ?? '(none)'}`);
    }
    for (const tag of rec.tags ?? []) {
      if (!(ALL_TAGS as readonly string[]).includes(tag)) badTag.push(`${rec.filename} → ${tag}`);
    }
    if (!rec.consent || !(CONSENT_VALUES as readonly string[]).includes(rec.consent)) {
      badConsent.push(`${rec.filename} → ${rec.consent ?? '(none)'}`);
    }
    if (!rec.captured_at || !/[+-]\d{2}:\d{2}$/.test(rec.captured_at)) {
      badTimestamp.push(`${rec.filename} → ${rec.captured_at ?? '(none)'}`);
    }
    if (!rec.image_width || !rec.image_height) badDims.push(rec.filename);
  }

  add('error', 'particular plates failing LLLDDD', 'Required format for `particular` (§2.4).', badPlate);
  add('error', 'Invalid plate_type', 'Not one of the nine allowed values.', badType);
  add('error', 'Unknown tags', 'Outside the §2.5 vocabulary — the importer rejects these.', badTag);
  add('error', 'Missing or invalid consent', 'Every record needs a §2.6 value.', badConsent);
  add('error', 'Timestamp without offset', '`captured_at` must carry a local UTC offset.', badTimestamp);
  add('warn', 'Missing image dimensions', 'Optional, but cross-checked on import.', badDims);

  // Duplicate filenames across the two directories.
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const kind of KINDS) {
    for (const name of onDisk[kind]) {
      if (seen.has(name)) duplicates.push(name);
      seen.add(name);
    }
  }
  add('error', 'Duplicate filenames', 'The same filename exists in both directories.', duplicates);

  return {
    imagesOnDisk: { testset: onDisk.testset.length, close_ups: onDisk.close_ups.length },
    jsonlLines: total,
    liveRecords: live.length,
    tombstones: tombstoned.length,
    issues,
  };
}
