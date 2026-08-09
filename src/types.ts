import { Consent, Kind, PlateType, Tag } from './spec';

/**
 * One line of captures.jsonl (§2.3/§2.4).
 *
 * Corner fields are absent by design — the desktop tool adds them later.
 */
export type CaptureRecord = {
  schema: 1;
  filename: string;
  kind?: Kind;
  plate?: string;
  plate_type?: PlateType;
  tags?: Tag[];
  consent?: Consent;
  session?: string;
  captured_at?: string;
  image_width?: number;
  image_height?: number;
  device?: string;
  app_version?: string;
  deleted?: boolean;
  note?: string;
};

/** A photo written to disk but not yet labelled. */
export type PendingCapture = {
  filename: string;
  kind: Kind;
  uri: string;
  width: number;
  height: number;
  capturedAt: string;
  session: string;
  stickyTags: Tag[];
  /** Non-fatal things noticed while normalising the JPEG; shown on the label screen. */
  warnings: string[];
  /** Plate text carried over from a Retake. */
  carriedPlate?: string;
};
