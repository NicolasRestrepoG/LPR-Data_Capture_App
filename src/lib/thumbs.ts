import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';

import { Kind } from '../spec';
import { imageFile } from './storage';

/**
 * Thumbnails live in the cache directory, never inside `alpr_capture/` — they
 * must not end up in the exported folder. Full-resolution JPEGs are far too
 * heavy to scroll a 240-row list with.
 */
const THUMB_WIDTH = 360;

const thumbDir = () => new Directory(Paths.cache, 'alpr_thumbs');

async function buildThumb(kind: Kind, filename: string): Promise<string | null> {
  const source = imageFile(kind, filename);
  if (!source.exists) return null;

  const dir = thumbDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const cached = new File(dir, filename);
  if (cached.exists && cached.size > 0) return cached.uri;

  const image = await ImageManipulator.manipulate(source.uri).resize({ width: THUMB_WIDTH }).renderAsync();
  const saved = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  const produced = new File(saved.uri);
  produced.move(cached);
  return cached.uri;
}

export function useThumb(kind: Kind | undefined, filename: string | undefined): string | null {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUri(null);
    if (!kind || !filename) return;
    buildThumb(kind, filename)
      .then((result) => {
        if (!cancelled) setUri(result);
      })
      .catch(() => {
        // Fall back to the full-resolution file rather than showing nothing.
        if (!cancelled) setUri(imageFile(kind, filename).uri);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, filename]);

  return uri;
}

export function invalidateThumb(filename: string): void {
  const cached = new File(thumbDir(), filename);
  if (cached.exists) cached.delete();
}
