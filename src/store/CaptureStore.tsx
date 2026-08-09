import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Consent, Kind, STICKY_TAGS, Tag } from '../spec';
import { CaptureRecord } from '../types';
import { computeCoverage, computeSlices } from '../lib/coverage';
import {
  appendLine,
  ensureLayout,
  listImageFilenames,
  liveRecords,
  readJsonl,
} from '../lib/storage';
import { seqCeilingForSlot, seqFloorForSlot, seqFromFilename } from '../lib/time';

const PREFS_KEY = 'alpr.prefs.v1';
const SEQ_KEY = 'alpr.seq.v1';

type Prefs = {
  session: string;
  kind: Kind;
  consent: Consent;
  stickyTags: Tag[];
  sessionStartedAt: Record<string, string>;
  /** Which block of the §2.2 sequence space this phone owns. See spec.ts. */
  deviceSlot: number;
};

const DEFAULT_PREFS: Prefs = {
  session: 's1',
  kind: 'testset',
  consent: 'visitor-signage',
  stickyTags: [],
  sessionStartedAt: {},
  deviceSlot: 1,
};

type Store = {
  ready: boolean;
  /** Every line, in file order — the audit trail. */
  lines: CaptureRecord[];
  /** Resolved (last-wins), tombstones removed, newest first. */
  records: CaptureRecord[];
  coverage: ReturnType<typeof computeCoverage>;
  slices: (kind: Kind) => ReturnType<typeof computeSlices>;

  session: string;
  sessions: string[];
  setSession: (s: string) => void;
  addSession: () => string;
  sessionStartedAt: (s: string) => string | undefined;

  kind: Kind;
  setKind: (k: Kind) => void;
  consent: Consent;
  setConsent: (c: Consent) => void;
  stickyTags: Tag[];
  toggleSticky: (t: Tag) => void;

  device: string;
  appVersion: string;

  deviceSlot: number;
  setDeviceSlot: (slot: number) => void;
  /** The next filename's sequence number, for showing the block on screen. */
  peekSeq: number;
  /** True when this slot has issued so many captures it could reach the next block. */
  slotExhausted: boolean;

  nextSeq: () => Promise<number>;
  save: (rec: CaptureRecord) => void;
  tombstone: (filename: string) => void;
  reload: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function CaptureStoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [lines, setLines] = useState<CaptureRecord[]>([]);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const seqRef = useRef(0);
  // Mirrors seqRef so the session screen can show which block is in use.
  const [seqPeek, setSeqPeek] = useState(0);

  const device = Device.modelName ?? Device.deviceName ?? 'unknown';
  const appVersion = (Constants.expoConfig?.version as string | undefined) ?? '1.0.0';

  const reload = useCallback(() => {
    ensureLayout();
    setLines(readJsonl().lines);
  }, []);

  useEffect(() => {
    (async () => {
      ensureLayout();
      const { lines: parsed } = readJsonl();
      setLines(parsed);

      let loaded = DEFAULT_PREFS;
      const storedPrefs = await AsyncStorage.getItem(PREFS_KEY);
      if (storedPrefs) {
        try {
          loaded = { ...DEFAULT_PREFS, ...(JSON.parse(storedPrefs) as Partial<Prefs>) };
          setPrefs(loaded);
        } catch {
          // Corrupt prefs are not worth failing a shoot over.
        }
      }

      // §2.2 — monotonic across the whole install. Recovered from whatever
      // evidence survives: the JSONL, the files on disk, a stored floor, and
      // the device slot's reserved block.
      const storedSeq = parseInt((await AsyncStorage.getItem(SEQ_KEY)) ?? '0', 10) || 0;
      const fromJsonl = parsed.map((r) => seqFromFilename(r.filename) ?? 0);
      const fromDisk = [...listImageFilenames('testset'), ...listImageFilenames('close_ups')].map(
        (n) => seqFromFilename(n) ?? 0
      );
      seqRef.current = Math.max(
        storedSeq,
        seqFloorForSlot(loaded.deviceSlot),
        ...fromJsonl,
        ...fromDisk
      );
      setSeqPeek(seqRef.current);

      setReady(true);
    })();
  }, []);

  const persistPrefs = useCallback((next: Prefs) => {
    setPrefs(next);
    void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
  }, []);

  const records = useMemo(() => liveRecords(lines), [lines]);
  const coverage = useMemo(() => computeCoverage(records), [records]);
  const slices = useCallback((kind: Kind) => computeSlices(records, kind), [records]);

  const sessions = useMemo(() => {
    const found = new Set<string>(['s1']);
    for (const rec of lines) if (rec.session) found.add(rec.session);
    found.add(prefs.session);
    return [...found].sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ''), 10);
      const nb = parseInt(b.replace(/\D/g, ''), 10);
      return Number.isNaN(na) || Number.isNaN(nb) ? a.localeCompare(b) : na - nb;
    });
  }, [lines, prefs.session]);

  const nextSeq = useCallback(async () => {
    seqRef.current += 1;
    setSeqPeek(seqRef.current);
    await AsyncStorage.setItem(SEQ_KEY, String(seqRef.current));
    return seqRef.current;
  }, []);

  /**
   * Raising the slot moves the counter into that block. Lowering it never moves
   * the counter backwards — §2.2 requires the sequence to stay monotonic, and
   * reusing a number would overwrite an existing capture.
   */
  const setDeviceSlot = useCallback(
    (slot: number) => {
      const floor = seqFloorForSlot(slot);
      if (floor > seqRef.current) {
        seqRef.current = floor;
        setSeqPeek(floor);
        void AsyncStorage.setItem(SEQ_KEY, String(floor));
      }
      persistPrefs({ ...prefs, deviceSlot: slot });
    },
    [persistPrefs, prefs]
  );

  const save = useCallback(
    (rec: CaptureRecord) => {
      appendLine(rec);
      setLines((prev) => [...prev, rec]);
      if (rec.session && !prefs.sessionStartedAt[rec.session]) {
        persistPrefs({
          ...prefs,
          sessionStartedAt: { ...prefs.sessionStartedAt, [rec.session]: new Date().toISOString() },
        });
      }
    },
    [persistPrefs, prefs]
  );

  const tombstone = useCallback((filename: string) => {
    const rec: CaptureRecord = { schema: 1, filename, deleted: true };
    appendLine(rec);
    setLines((prev) => [...prev, rec]);
  }, []);

  const value: Store = {
    ready,
    lines,
    records,
    coverage,
    slices,

    session: prefs.session,
    sessions,
    setSession: (s) => persistPrefs({ ...prefs, session: s }),
    addSession: () => {
      const numbers = sessions
        .map((s) => parseInt(s.replace(/\D/g, ''), 10))
        .filter((n) => !Number.isNaN(n));
      const next = `s${(numbers.length ? Math.max(...numbers) : 0) + 1}`;
      persistPrefs({ ...prefs, session: next });
      return next;
    },
    sessionStartedAt: (s) => prefs.sessionStartedAt[s],

    kind: prefs.kind,
    setKind: (k) => persistPrefs({ ...prefs, kind: k }),
    consent: prefs.consent,
    setConsent: (c) => persistPrefs({ ...prefs, consent: c }),
    stickyTags: prefs.stickyTags.filter((t) => (STICKY_TAGS as readonly string[]).includes(t)),
    toggleSticky: (t) =>
      persistPrefs({
        ...prefs,
        stickyTags: prefs.stickyTags.includes(t)
          ? prefs.stickyTags.filter((x) => x !== t)
          : [...prefs.stickyTags, t],
      }),

    device,
    appVersion,

    deviceSlot: prefs.deviceSlot,
    setDeviceSlot,
    peekSeq: seqPeek + 1,
    slotExhausted: seqPeek + 1 > seqCeilingForSlot(prefs.deviceSlot),

    nextSeq,
    save,
    tombstone,
    reload,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside CaptureStoreProvider');
  return ctx;
}
