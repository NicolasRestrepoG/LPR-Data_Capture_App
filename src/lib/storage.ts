import { Directory, File, Paths } from 'expo-file-system';

import { KINDS, Kind } from '../spec';
import { CaptureRecord } from '../types';
import { parseJsonlText, serializeRecord } from './record';

export { liveRecords, resolveRecords, serializeRecord } from './record';

export const ROOT_NAME = 'alpr_capture';
export const JSONL_NAME = 'captures.jsonl';

export const rootDir = () => new Directory(Paths.document, ROOT_NAME);
export const kindDir = (kind: Kind) => new Directory(rootDir(), kind);
export const jsonlFile = () => new File(rootDir(), JSONL_NAME);
export const imageFile = (kind: Kind, filename: string) => new File(kindDir(kind), filename);

/** Creates `alpr_capture/{testset,close_ups}/` and an empty captures.jsonl if missing. */
export function ensureLayout(): void {
  const root = rootDir();
  if (!root.exists) root.create({ intermediates: true });
  for (const kind of KINDS) {
    const dir = new Directory(root, kind);
    if (!dir.exists) dir.create({ intermediates: true });
  }
  const jsonl = jsonlFile();
  if (!jsonl.exists) jsonl.create({ intermediates: true });
}

/**
 * Appends one line and returns. §4 rule 2 — one line, written straight
 * through; never buffered in memory to be flushed later.
 *
 * A positioned write at the current end of file, not read-modify-write: the
 * existing bytes are never touched, so a crash mid-write can only truncate the
 * line being added.
 */
export function appendLine(rec: CaptureRecord): void {
  ensureLayout();
  const bytes = utf8Encode(serializeRecord(rec) + '\n');
  const handle = jsonlFile().open();
  try {
    handle.offset = handle.size ?? 0;
    handle.writeBytes(bytes);
  } finally {
    handle.close();
  }
}

/**
 * Hand-rolled rather than relying on a `TextEncoder` global, whose presence
 * varies by JS engine. `note` is free text, so non-ASCII has to survive.
 */
function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    // Combine a surrogate pair into one code point.
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = (code - 0xd800) * 0x400 + (low - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

export type JsonlReadResult = ReturnType<typeof parseJsonlText>;

export function readJsonl(): JsonlReadResult {
  ensureLayout();
  const file = jsonlFile();
  if (!file.exists || file.size === 0) return { lines: [], malformed: 0, total: 0 };
  return parseJsonlText(file.textSync());
}

export function listImageFilenames(kind: Kind): string[] {
  ensureLayout();
  return kindDir(kind)
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .map((f) => f.name)
    .filter((name) => name.endsWith('.jpg'))
    .sort();
}
