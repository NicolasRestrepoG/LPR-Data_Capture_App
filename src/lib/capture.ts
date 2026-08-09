import { CameraCapturedPicture } from 'expo-camera';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { Kind } from '../spec';
import { MIRRORED_ORIENTATIONS, readJpegHeader } from './jpeg';
import { ensureLayout, imageFile } from './storage';

/** Raised when the camera hands back a mirrored frame. §6: never ship one of these. */
export class MirroredImageError extends Error {
  constructor(orientation: number) {
    super(
      `The camera returned a MIRRORED image (EXIF orientation ${orientation}). ` +
        'This photo was discarded. Do not shoot until this is fixed — a mirrored ' +
        'plate is a permanently wrong label.'
    );
    this.name = 'MirroredImageError';
  }
}

export type NormalizedImage = {
  width: number;
  height: number;
  warnings: string[];
};

/**
 * Bakes EXIF rotation into pixels and strips the orientation tag (§6), then
 * moves the file to `alpr_capture/{kind}/{filename}`.
 *
 * Re-encoding is avoided whenever the camera already wrote upright pixels, so
 * the common path has a single JPEG history. When rotation *is* needed we
 * re-encode at quality 1.0, because a wrong orientation silently breaks
 * rectification while a second high-quality encode does not.
 *
 * Returns the dimensions as a raw header read sees them — which is what goes
 * into `image_width`/`image_height`.
 */
export async function normalizeAndStore(
  photo: CameraCapturedPicture,
  kind: Kind,
  filename: string
): Promise<NormalizedImage> {
  ensureLayout();
  const warnings: string[] = [];

  let currentUri = photo.uri;
  let header = readJpegHeader(currentUri);

  if (header.orientation !== null && MIRRORED_ORIENTATIONS.includes(header.orientation)) {
    safeDelete(currentUri);
    throw new MirroredImageError(header.orientation);
  }

  if (header.orientation !== null && header.orientation !== 1) {
    const rotated = await bakeRotation(currentUri, header.orientation);
    safeDelete(currentUri);
    currentUri = rotated;
    header = readJpegHeader(currentUri);

    if (header.orientation !== null && MIRRORED_ORIENTATIONS.includes(header.orientation)) {
      safeDelete(currentUri);
      throw new MirroredImageError(header.orientation);
    }
    if (header.orientation !== null && header.orientation !== 1) {
      warnings.push(
        `EXIF orientation is still ${header.orientation} after normalising. ` +
          'Verify this image against the real plate before trusting it.'
      );
    }
  }

  if (photo.width && photo.height) {
    const cameraMax = Math.max(photo.width, photo.height);
    const headerMax = Math.max(header.width, header.height);
    if (cameraMax !== headerMax) {
      warnings.push(
        `Camera reported ${photo.width}×${photo.height} but the file header says ` +
          `${header.width}×${header.height}. The header value was recorded.`
      );
    }
  }

  const dest = imageFile(kind, filename);
  if (dest.exists) dest.delete();
  new File(currentUri).move(dest);

  return { width: header.width, height: header.height, warnings };
}

/**
 * The manipulator decodes the image already oriented and re-encodes without an
 * orientation tag, so a plain render/save is what bakes the rotation in.
 */
async function bakeRotation(uri: string, _orientation: number): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await image.saveAsync({ compress: 1, format: SaveFormat.JPEG });
  return saved.uri;
}

function safeDelete(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A leftover file in the cache directory is harmless.
  }
}

/** Discards an image written before labelling (Retake / Discard). */
export function discardCapture(kind: Kind, filename: string): void {
  const file = imageFile(kind, filename);
  if (file.exists) file.delete();
}
