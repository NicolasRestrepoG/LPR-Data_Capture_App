import { SEQ_BLOCK } from '../spec';

const pad = (n: number, len = 2) => String(Math.abs(Math.trunc(n))).padStart(len, '0');

/**
 * ISO 8601 with a real local offset (§2.4). Not UTC — local time is what tells
 * you the shot was taken at dusk.
 */
export function localIso(d: Date = new Date()): string {
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const offset = `${sign}${pad(offsetMin / 60)}:${pad(Math.abs(offsetMin) % 60)}`;
  return `${date}T${time}${offset}`;
}

/** `{session}_{YYYYMMDD}_{HHMMSS}_{seq:04d}.jpg` (§2.2). */
export function captureFilename(session: string, seq: number, d: Date = new Date()): string {
  const stamp =
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${session}_${stamp}_${String(seq).padStart(4, '0')}.jpg`;
}

/** Pulls the trailing 4-digit sequence back out of a filename, for the monotonic counter. */
export function seqFromFilename(name: string): number | null {
  const m = /_(\d{4})\.jpg$/.exec(name);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * The counter value a device slot starts from; the first sequence it issues is
 * one greater. Slot 1 yields 0, so a single-phone shoot still numbers from
 * 0001. Each further slot takes the next disjoint block.
 */
export function seqFloorForSlot(slot: number): number {
  return (Math.max(1, slot) - 1) * SEQ_BLOCK;
}

/** The last sequence a slot may issue before it would run into the next block. */
export function seqCeilingForSlot(slot: number): number {
  return seqFloorForSlot(slot) + SEQ_BLOCK;
}

export function clockHHMM(d: Date = new Date()): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
