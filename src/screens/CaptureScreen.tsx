import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import FieldCard from '../components/FieldCard';
import { Button, Chip } from '../components/ui';
import { MirroredImageError, discardCapture, normalizeAndStore } from '../lib/capture';
import { imageFile } from '../lib/storage';
import { captureFilename, localIso } from '../lib/time';
import { KIND_LABEL, PLATE_ASPECT, STICKY_TAGS, TAG_LABEL } from '../spec';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';
import { PendingCapture } from '../types';

export default function CaptureScreen({
  onBack,
  onCaptured,
  carriedPlate,
}: {
  onBack: () => void;
  onCaptured: (pending: PendingCapture) => void;
  carriedPlate?: string;
}) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [showCard, setShowCard] = useState(false);

  const flashOn = store.stickyTags.includes('flash');
  const missing = store.coverage.missing[store.kind];
  const sessionCount = store.records.filter((r) => r.session === store.session).length;

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  /**
   * §6 — full sensor resolution. On Android the default is not the largest
   * available size, so pick it explicitly. iOS already captures at full photo
   * dimensions and returns an empty list here.
   */
  const onCameraReady = useCallback(async () => {
    setReady(true);
    if (Platform.OS !== 'android') return;
    try {
      const sizes = (await cameraRef.current?.getAvailablePictureSizesAsync()) ?? [];
      const best = sizes
        .map((s) => {
          const [w, h] = s.split('x').map(Number);
          return { s, area: (w || 0) * (h || 0) };
        })
        .filter((x) => x.area > 0)
        .sort((a, b) => b.area - a.area)[0];
      if (best) setPictureSize(best.s);
    } catch {
      // Fall back to the camera default.
    }
  }, []);

  const shoot = useCallback(async () => {
    if (busy || !ready) return;
    setBusy(true);

    const kind = store.kind;
    let filename: string | null = null;
    try {
      const photo = await cameraRef.current?.takePictureAsync({
        quality: 1, // §6 — maximum JPEG quality.
        exif: true,
        skipProcessing: false, // Let the camera resolve orientation before we check it.
        mirror: false, // §6 — never mirror.
        shutterSound: true,
      });
      if (!photo) throw new Error('The camera returned no image.');

      const now = new Date();
      const seq = await store.nextSeq();
      filename = captureFilename(store.session, seq, now);

      // §4 rule 1 — the image file lands on disk before the form opens.
      const { width: imgW, height: imgH, warnings } = await normalizeAndStore(photo, kind, filename);

      onCaptured({
        filename,
        kind,
        uri: imageFile(kind, filename).uri,
        width: imgW,
        height: imgH,
        capturedAt: localIso(now),
        session: store.session,
        stickyTags: store.stickyTags,
        warnings,
        carriedPlate,
      });
    } catch (err) {
      if (filename) discardCapture(kind, filename);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert(
        err instanceof MirroredImageError ? 'MIRRORED IMAGE — STOP' : 'Capture failed',
        message
      );
    } finally {
      setBusy(false);
    }
  }, [busy, carriedPlate, onCaptured, ready, store]);

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { padding: 24, gap: 16 }]}>
        <Text style={styles.permText}>
          Camera access is required. Photos are written to this device only — nothing is uploaded.
        </Text>
        <Button title="Grant camera access" onPress={() => void requestPermission()} />
        <Button title="Back" variant="secondary" onPress={onBack} />
      </View>
    );
  }

  const guideWidth = width * 0.78;
  const guideHeight = guideWidth / PLATE_ASPECT;

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back" // §6 — rear camera only, no switch control anywhere.
        mirror={false}
        mode="picture"
        flash={flashOn ? 'on' : 'off'}
        autofocus="off"
        animateShutter={false}
        pictureSize={pictureSize}
        onCameraReady={() => void onCameraReady()}
        onMountError={(e) => Alert.alert('Camera failed to start', e.message)}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.counter}>
          {store.session} · {sessionCount}
        </Text>
        <Pressable onPress={() => setShowCard(true)} hitSlop={10} style={styles.helpButton}>
          <Text style={styles.helpText}>?</Text>
        </Pressable>
        <View style={styles.modeToggle}>
          {(['testset', 'close_ups'] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => store.setKind(k)}
              style={[styles.modeButton, store.kind === k && styles.modeButtonActive]}>
              <Text style={[styles.modeText, store.kind === k && styles.modeTextActive]}>
                {KIND_LABEL[k]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.stickyRow}>
        {STICKY_TAGS.map((tag) => (
          <Chip
            key={tag}
            label={TAG_LABEL[tag]}
            compact
            active={store.stickyTags.includes(tag)}
            tone="accent"
            onPress={() => store.toggleSticky(tag)}
          />
        ))}
      </View>

      <View pointerEvents="none" style={styles.guideWrap}>
        <View style={[styles.guide, { width: guideWidth, height: guideHeight }]} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <MissingLine missing={missing} kind={store.kind} />
        <Pressable onPress={() => void shoot()} disabled={busy || !ready} style={styles.shutterHit}>
          <View style={[styles.shutterOuter, (busy || !ready) && { opacity: 0.4 }]}>
            {busy ? (
              <ActivityIndicator color={C.bg} />
            ) : (
              <View style={[styles.shutterInner, flashOn && { backgroundColor: '#FFD76E' }]} />
            )}
          </View>
        </Pressable>
      </View>

      {/* Guide §9, over the live preview — the camera stays mounted behind it. */}
      <Modal
        visible={showCard}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCard(false)}>
        <Pressable style={styles.cardBackdrop} onPress={() => setShowCard(false)}>
          <ScrollView
            contentContainerStyle={{
              padding: S.pad,
              paddingTop: insets.top + 24,
              paddingBottom: insets.bottom + 24,
            }}
            showsVerticalScrollIndicator={false}>
            <Pressable onPress={() => {}}>
              <FieldCard />
              <Text style={styles.cardDismiss}>tap outside to close</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Modal>
    </View>
  );
}

/** §3.2 — the reason the app exists. Shortfalls, not counts. */
function MissingLine({ missing, kind }: { missing: [string, number][]; kind: string }) {
  if (!missing.length) {
    return (
      <Text style={[styles.missing, { color: C.ok }]}>
        {kind === 'testset' ? 'testset' : 'close-ups'}: every character at target ✓
      </Text>
    );
  }
  const shown = missing.slice(0, 14);
  return (
    <Text style={styles.missing} numberOfLines={2}>
      <Text style={{ color: C.dim }}>missing: </Text>
      {shown.map(([ch, short]) => `${ch}×${short}`).join('  ')}
      {missing.length > shown.length ? '  …' : ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  permText: { color: C.text, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingBottom: 8,
    backgroundColor: C.overlay,
  },
  back: { color: '#fff', fontSize: 30, lineHeight: 32, width: 22 },
  counter: { color: '#fff', fontSize: 15, fontWeight: '700', flex: 1 },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    padding: 2,
  },
  modeButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  modeButtonActive: { backgroundColor: '#fff' },
  modeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  modeTextActive: { color: '#000' },
  stickyRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  guideWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guide: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    borderRadius: 4,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: 14,
    paddingTop: 12,
    backgroundColor: C.overlay,
  },
  missing: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 14,
    textAlign: 'center',
  },
  helpButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpText: { color: '#fff', fontSize: 15, fontWeight: '800', lineHeight: 18 },
  cardBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)' },
  cardDismiss: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: 14 },
  shutterHit: { padding: 6 },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
});
