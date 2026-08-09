/**
 * Pure JPEG header parsing — no native imports, so it can be exercised on a
 * desktop against real camera files (`npm run verify:jpeg`).
 *
 * §6 requires `image_width`/`image_height` in the JSONL to equal what a raw
 * header read returns, so we read the header rather than trusting whatever
 * dimensions the camera or the image manipulator reports.
 */
export type JpegHeader = {
  width: number;
  height: number;
  /** EXIF Orientation tag, or null when the file carries none. */
  orientation: number | null;
};

/** Orientations 2, 4, 5 and 7 include a mirror. §6: a mirrored plate is catastrophic. */
export const MIRRORED_ORIENTATIONS = [2, 4, 5, 7];

/** Clockwise rotation, in degrees, needed to bring each orientation upright. */
export const ORIENTATION_ROTATION: Record<number, number> = { 1: 0, 3: 180, 6: 90, 8: 270 };

export function parseJpegHeader(b: Uint8Array): JpegHeader {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) {
    throw new Error('Not a JPEG (missing SOI)');
  }
  let orientation: number | null = null;
  let pos = 2;

  while (pos + 3 < b.length) {
    if (b[pos] !== 0xff) {
      pos++;
      continue;
    }
    let marker = b[pos + 1];
    // 0xFF fill bytes may pad the gap before a marker.
    while (marker === 0xff && pos + 2 < b.length) {
      pos++;
      marker = b[pos + 1];
    }
    // Standalone markers carry no payload.
    if (marker === 0x01 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
      pos += 2;
      continue;
    }
    // End of image, or start of entropy-coded scan data — nothing useful past here.
    if (marker === 0xd9 || marker === 0xda) break;

    if (pos + 4 > b.length) break;
    const segLen = (b[pos + 2] << 8) | b[pos + 3];
    if (segLen < 2) break;
    const body = pos + 4;
    const bodyLen = segLen - 2;

    if (marker === 0xe1 && orientation === null) {
      orientation = parseExifOrientation(b, body, bodyLen);
    }

    // SOF0..SOF15, excluding DHT (C4), JPG (C8) and DAC (CC).
    const isSOF =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSOF) {
      if (body + 5 > b.length) break;
      // payload: precision(1) height(2) width(2) components(1) …
      return {
        height: (b[body + 1] << 8) | b[body + 2],
        width: (b[body + 3] << 8) | b[body + 4],
        orientation,
      };
    }
    pos = body + bodyLen;
  }
  throw new Error('JPEG has no SOF marker in the bytes provided');
}

function parseExifOrientation(b: Uint8Array, off: number, len: number): number | null {
  // APP1 payload must start with "Exif\0\0".
  if (len < 14) return null;
  const magic = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  for (let i = 0; i < magic.length; i++) if (b[off + i] !== magic[i]) return null;

  const tiff = off + 6;
  const le = b[tiff] === 0x49 && b[tiff + 1] === 0x49;
  const be = b[tiff] === 0x4d && b[tiff + 1] === 0x4d;
  if (!le && !be) return null;

  const u16 = (p: number) => (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
  const u32 = (p: number) =>
    le
      ? (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0
      : ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;

  if (u16(tiff + 2) !== 42) return null;
  const ifd0 = tiff + u32(tiff + 4);
  if (ifd0 + 2 > off + len) return null;

  const count = u16(ifd0);
  for (let i = 0; i < count; i++) {
    const entry = ifd0 + 2 + i * 12;
    if (entry + 12 > off + len) break;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8); // SHORT, stored inline
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}
