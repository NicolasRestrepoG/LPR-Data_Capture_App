import { File } from 'expo-file-system';

import { parseJpegHeader, type JpegHeader } from './jpegParse';

export { MIRRORED_ORIENTATIONS, ORIENTATION_ROTATION, parseJpegHeader } from './jpegParse';
export type { JpegHeader } from './jpegParse';

/** Reads the head of a file synchronously — enough to cover EXIF plus the SOF marker. */
export function readHead(uri: string, maxBytes = 512 * 1024): Uint8Array {
  const file = new File(uri);
  const n = Math.min(file.size || 0, maxBytes);
  if (n <= 0) throw new Error(`Cannot read ${uri}`);
  const handle = file.open();
  try {
    return handle.readBytes(n);
  } finally {
    handle.close();
  }
}

export function readJpegHeader(uri: string): JpegHeader {
  return parseJpegHeader(readHead(uri));
}
