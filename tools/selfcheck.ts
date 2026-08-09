/**
 * Desktop self-check for the parts of the app that decide whether the output is
 * importable — the JSONL contract, coverage arithmetic and the JPEG header
 * reader. Run with `npm run selfcheck` (Node 23+, type stripping).
 *
 * This is not a substitute for §8's on-device checklist. It catches the class
 * of mistake that would only surface after 240 photos.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { GUIDE, SESSION_PLAN } from '../src/content/guide';
import { computeCoverage, computeSlices, needsAttention } from '../src/lib/coverage';
import { parseJpegHeader } from '../src/lib/jpegParse';
import { liveRecords, parseJsonlText, resolveRecords, serializeRecord } from '../src/lib/record';
import {
  captureFilename,
  localIso,
  seqCeilingForSlot,
  seqFloorForSlot,
  seqFromFilename,
} from '../src/lib/time';
import { CHAR_TARGET, DEVICE_SLOTS, PLATE_RE } from '../src/spec';
import type { CaptureRecord } from '../src/types';

let failures = 0;
let checks = 0;

function ok(label: string, condition: boolean, detail = '') {
  checks++;
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  ok(label, a === e, `got ${a}, want ${e}`);
}

// ─────────────────────────────────────────────────────────────── §2.2 filenames
console.log('\nFilenames (§2.2)');
{
  const d = new Date(2026, 7, 9, 19, 30, 42);
  eq('format', captureFilename('s1', 1, d), 's1_20260809_193042_0001.jpg');
  eq('seq is zero-padded to four', captureFilename('s2', 4321, d), 's2_20260809_193042_4321.jpg');
  eq('seq round-trips', seqFromFilename('s1_20260809_193042_0007.jpg'), 7);
  ok('no uppercase or spaces', !/[A-Z\s]/.test(captureFilename('s1', 1, d)));
}

// ──────────────────────────────────────────── multi-phone sequence blocks (§2.2)
console.log('\nDevice slots — two phones must never collide (§2.2)');
{
  const d = new Date(2026, 7, 9, 19, 30, 42);
  eq('slot 1 still numbers from 0001', seqFloorForSlot(1) + 1, 1);
  ok('slot blocks are disjoint and ascending', DEVICE_SLOTS.every((s) => seqCeilingForSlot(s) <= seqFloorForSlot(s + 1)));
  ok('every slot stays inside four digits', DEVICE_SLOTS.every((s) => seqCeilingForSlot(s) <= 9999));

  // The collision this exists to prevent: same session, same second, same seq.
  const collide = new Set(DEVICE_SLOTS.map((s) => captureFilename('s1', seqFloorForSlot(s) + 1, d)));
  eq('two phones shooting the same second get different filenames', collide.size, DEVICE_SLOTS.length);

  // A whole slot's worth of captures never reaches the next slot's first name.
  const slot1 = new Set<string>();
  for (let i = 1; i <= 200; i++) slot1.add(captureFilename('s1', seqFloorForSlot(1) + i, d));
  ok('a 200-photo slot-1 shoot cannot reach slot 2', !slot1.has(captureFilename('s1', seqFloorForSlot(2) + 1, d)));

  ok('sequences stay four digits across a full shoot', /_\d{4}\.jpg$/.test(captureFilename('s3', seqCeilingForSlot(DEVICE_SLOTS[DEVICE_SLOTS.length - 1]), d)));
}

// ──────────────────────────────────────────────────────────── in-app guide
console.log('\nShooting guide content');
{
  const ids = GUIDE.map((s) => s.id);
  eq('every section id is unique', ids.length, new Set(ids).size);
  eq('all 14 sections present', GUIDE.length, 14);
  eq('sections are numbered 1..14 in order', GUIDE.map((s) => s.n), Array.from({ length: 14 }, (_, i) => i + 1));

  // The guide says to keep §2 (rhythm) and §9 (field card) open while shooting.
  eq('the two pinned sections are §2 and §9', GUIDE.filter((s) => s.pinned).map((s) => s.n), [2, 9]);

  ok('every section renders at least one block', GUIDE.every((s) => s.blocks.length > 0));
  ok('every section has a jump-bar label', GUIDE.every((s) => s.chip.trim().length > 0 && s.chip.length <= 12));

  // The source document arrived mis-encoded; make sure none of it survived.
  const text = JSON.stringify(GUIDE) + JSON.stringify(SESSION_PLAN);
  const mojibake = ['Â', 'â€', 'Ã©', 'â', 'ð'];
  for (const bad of mojibake) ok(`no mojibake sequence ${JSON.stringify(bad)}`, !text.includes(bad));

  // Session ids have to match what the app actually writes into `session`.
  ok('session plan ids match the app\'s session labels', SESSION_PLAN.every((p) => /^s\d+$/.test(p.id)));
  ok('session plan kinds are valid', SESSION_PLAN.every((p) => p.kind === 'testset' || p.kind === 'close_ups'));
  eq('the plan covers the spec minimums', SESSION_PLAN.filter((p) => p.kind === 'testset').reduce((n, p) => n + p.target, 0) >= 240, true);

  // Inline markers must be balanced or <Rich> renders stray asterisks.
  const inline = GUIDE.flatMap((s) =>
    s.blocks.flatMap((b) => {
      if (b.t === 'p' || b.t === 'sub') return [b.text];
      if (b.t === 'note') return [b.text, b.title ?? ''];
      if (b.t === 'ul' || b.t === 'ol' || b.t === 'check') return b.items;
      if (b.t === 'dl') return b.items.flatMap((i) => [i.term, i.desc, i.meta ?? '']);
      return [];
    })
  );
  ok('bold markers are balanced', inline.every((t) => (t.match(/\*\*/g) ?? []).length % 2 === 0));
  ok('code markers are balanced', inline.every((t) => (t.match(/`/g) ?? []).length % 2 === 0));
}

// ───────────────────────────────────────────────────────── §2.4 captured_at
console.log('\nTimestamps (§2.4)');
{
  const iso = localIso(new Date(2026, 7, 9, 19, 30, 42));
  ok('ISO 8601 with a UTC offset', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(iso), iso);
  ok('local wall-clock time, not UTC', iso.startsWith('2026-08-09T19:30:42'), iso);
}

// ────────────────────────────────────────────────────── §2.3/§2.4 serialization
console.log('\nJSONL contract (§2.3, §2.4)');
{
  const rec: CaptureRecord = {
    schema: 1,
    filename: 's1_20260809_193042_0001.jpg',
    kind: 'testset',
    plate: 'ABC123',
    plate_type: 'particular',
    tags: ['night', 'yaw_high'],
    consent: 'visitor-signage',
    session: 's1',
    captured_at: '2026-08-09T19:30:42-05:00',
    image_width: 4032,
    image_height: 3024,
    device: 'iPhone 15',
    app_version: '1.0.0',
  };
  eq(
    'matches the §2.3 example byte for byte',
    serializeRecord(rec),
    '{"schema":1,"filename":"s1_20260809_193042_0001.jpg","kind":"testset","plate":"ABC123",' +
      '"plate_type":"particular","tags":["night","yaw_high"],"consent":"visitor-signage",' +
      '"session":"s1","captured_at":"2026-08-09T19:30:42-05:00","image_width":4032,' +
      '"image_height":3024,"device":"iPhone 15","app_version":"1.0.0"}'
  );

  ok('one line, no embedded newline', !serializeRecord(rec).includes('\n'));

  const noPlate = serializeRecord({ ...rec, plate: undefined, plate_type: 'publico' });
  ok('plate omitted rather than null', !noPlate.includes('"plate"'), noPlate);

  ok(
    'no corner fields are ever emitted',
    !/corner|x1|y1|tl_|br_/.test(serializeRecord({ ...rec, note: 'ok' }))
  );

  const tomb = serializeRecord({ schema: 1, filename: rec.filename, deleted: true });
  eq('tombstone', tomb, '{"schema":1,"filename":"s1_20260809_193042_0001.jpg","deleted":true}');
}

// ───────────────────────────────────────────────────── §2.3 last-wins, tombstones
console.log('\nLast-wins and tombstones (§2.3)');
{
  const text = [
    serializeRecord({ schema: 1, filename: 'a.jpg', kind: 'testset', plate: 'ABC123', plate_type: 'particular' }),
    serializeRecord({ schema: 1, filename: 'b.jpg', kind: 'testset', plate: 'XYZ789', plate_type: 'particular' }),
    // an edit
    serializeRecord({ schema: 1, filename: 'a.jpg', kind: 'testset', plate: 'ABD123', plate_type: 'particular' }),
    // a delete
    serializeRecord({ schema: 1, filename: 'b.jpg', deleted: true }),
    'this is not json',
    '',
  ].join('\n');

  const { lines, malformed, total } = parseJsonlText(text);
  eq('malformed lines counted, not thrown', [lines.length, malformed, total], [4, 1, 5]);

  const resolved = resolveRecords(lines);
  eq('edit replaces the earlier line', resolved.get('a.jpg')?.plate, 'ABD123');
  eq('tombstone survives resolution', resolved.get('b.jpg')?.deleted, true);

  const live = liveRecords(lines);
  eq('tombstoned record is excluded', live.map((r) => r.filename), ['a.jpg']);
}

// ───────────────────────────────────────────────────────────── §5 coverage logic
console.log('\nCoverage (§5)');
{
  const mk = (filename: string, plate: string | undefined, extra: Partial<CaptureRecord> = {}): CaptureRecord => ({
    schema: 1,
    filename,
    kind: 'testset',
    plate,
    plate_type: 'particular',
    tags: [],
    consent: 'visitor-signage',
    session: 's1',
    ...extra,
  });

  const records = [
    mk('1.jpg', 'ABC123'),
    mk('2.jpg', 'ABC123'),
    mk('3.jpg', 'AAA111'),
    // Not counted: wrong type, no plate, wrong kind for the testset tally.
    mk('4.jpg', 'ZZZ999', { plate_type: 'publico' }),
    mk('5.jpg', undefined, { plate_type: 'unknown' }),
    mk('6.jpg', 'QQQ777', { kind: 'close_ups' }),
  ];

  const cov = computeCoverage(records);
  eq('A counted across repeats', cov.counts.testset.A, 5);
  eq('B counted once per occurrence', cov.counts.testset.B, 2);
  eq('1 counted', cov.counts.testset['1'], 5);
  eq('non-particular ignored', cov.counts.testset.Z, 0);
  eq('close_ups is a separate tally', cov.counts.close_ups.Q, 3);
  eq('close_ups does not leak into testset', cov.counts.testset.Q, 0);

  const missingA = cov.missing.testset.find(([c]) => c === 'A');
  eq('A is at target, so absent from missing', missingA, undefined);
  const missingW = cov.missing.testset.find(([c]) => c === 'W');
  eq('shortfall, not count', missingW, ['W', CHAR_TARGET.testset]);
  const missingQclose = cov.missing.close_ups.find(([c]) => c === 'Q');
  eq('close_ups target is 2, Q already met', missingQclose, undefined);

  const slices = computeSlices(
    [
      mk('n1.jpg', 'ABC123', { tags: ['night'] }),
      mk('n2.jpg', 'ABC123', { tags: ['night', 'flash'] }),
      mk('d1.jpg', 'ABC123', { tags: ['yaw_high'] }),
      mk('x1.jpg', undefined, { plate_type: 'non_plate' }),
    ],
    'testset'
  );
  eq('night share', slices.nightShare, 0.5);
  eq('flash share of night', slices.flashShareOfNight, 0.5);
  eq('yaw share', slices.yawShare, 0.25);
  eq('negatives counted', slices.negatives, 1);
  eq('particular counted', slices.particular, 3);

  ok('particular with a bad plate needs attention', needsAttention(mk('bad.jpg', 'AB1234')));
  ok('unknown type needs attention', needsAttention(mk('u.jpg', undefined, { plate_type: 'unknown' })));
  ok('publico with no plate is fine', !needsAttention(mk('p.jpg', undefined, { plate_type: 'publico' })));
}

// ────────────────────────────────────────────────────────── §2.4 plate format
console.log('\nPlate format (§2.4)');
{
  for (const good of ['ABC123', 'QWX007', 'AAA000']) ok(`${good} accepted`, PLATE_RE.test(good));
  for (const bad of ['abc123', 'AB1234', 'ABC12', 'ABC1234', 'A1C123', '', 'ABC 123'])
    ok(`${bad || '(empty)'} rejected`, !PLATE_RE.test(bad));
}

// ──────────────────────────────────────────────────────── §6 JPEG header reader
console.log('\nJPEG header reader (§6)');
{
  const dir = mkdtempSync(join(tmpdir(), 'alpr-selfcheck-'));
  try {
    const seed = [
      '/System/Library/CoreServices/DefaultDesktop.heic',
      '/System/Library/CoreServices/DefaultBackground.jpg',
      '/System/Library/Desktop Pictures/Solid Colors/Black.png',
      '/usr/share/pixmaps/debian-logo.png',
    ].find(existsSync);
    if (!seed) throw new Error('no system image available to build fixtures from');

    const source = join(dir, 'src.png');
    // A 640×360 canvas — landscape, so a rotation mistake is obvious.
    execFileSync(
      '/usr/bin/sips',
      ['-s', 'format', 'png', '--resampleHeightWidth', '360', '640', seed, '--out', source],
      { stdio: 'ignore' }
    );

    const jpg = join(dir, 'plain.jpg');
    execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', 'best', source, '--out', jpg], {
      stdio: 'ignore',
    });

    const header = parseJpegHeader(new Uint8Array(readFileSync(jpg)));
    const sips = execFileSync('/usr/bin/sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', jpg], {
      encoding: 'utf8',
    });
    const sipsW = Number(/pixelWidth:\s*(\d+)/.exec(sips)?.[1]);
    const sipsH = Number(/pixelHeight:\s*(\d+)/.exec(sips)?.[1]);
    eq('dimensions match an independent reader', [header.width, header.height], [sipsW, sipsH]);
    ok('orientation is absent or upright', header.orientation === null || header.orientation === 1, String(header.orientation));

    // A file carrying EXIF orientation 6 (90° CW) must be detected, not silently trusted.
    const rotated = join(dir, 'rot6.jpg');
    writeFileSync(rotated, withExifOrientation(readFileSync(jpg), 6));
    const rotHeader = parseJpegHeader(new Uint8Array(readFileSync(rotated)));
    eq('EXIF orientation 6 is read back', rotHeader.orientation, 6);
    eq('stored dimensions are unchanged by the tag', [rotHeader.width, rotHeader.height], [sipsW, sipsH]);

    const mirrored = join(dir, 'rot2.jpg');
    writeFileSync(mirrored, withExifOrientation(readFileSync(jpg), 2));
    eq('mirrored orientation 2 is read back', parseJpegHeader(new Uint8Array(readFileSync(mirrored))).orientation, 2);

    let threw = false;
    try {
      parseJpegHeader(new Uint8Array([0x00, 0x01, 0x02, 0x03]));
    } catch {
      threw = true;
    }
    ok('a non-JPEG throws rather than returning zeros', threw);
  } catch (err) {
    failures++;
    console.log(`  ✗ JPEG fixtures could not be built — ${err instanceof Error ? err.message : err}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures) {
  console.log(`${failures} FAILED`);
  process.exit(1);
}

/** Splices a minimal big-endian EXIF APP1 segment carrying Orientation into a JPEG. */
function withExifOrientation(jpeg: Buffer, orientation: number): Buffer {
  const tiff = Buffer.alloc(26);
  tiff.write('MM', 0, 'ascii'); // big-endian
  tiff.writeUInt16BE(42, 2);
  tiff.writeUInt32BE(8, 4); // IFD0 offset, relative to the TIFF header
  tiff.writeUInt16BE(1, 8); // one entry
  tiff.writeUInt16BE(0x0112, 10); // Orientation
  tiff.writeUInt16BE(3, 12); // SHORT
  tiff.writeUInt32BE(1, 14); // count
  tiff.writeUInt16BE(orientation, 18); // value, inline (padded to 4 bytes)
  tiff.writeUInt32BE(0, 22); // no next IFD

  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const segment = Buffer.alloc(4 + payload.length);
  segment.writeUInt8(0xff, 0);
  segment.writeUInt8(0xe1, 1);
  segment.writeUInt16BE(payload.length + 2, 2);
  payload.copy(segment, 4);

  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]);
}
