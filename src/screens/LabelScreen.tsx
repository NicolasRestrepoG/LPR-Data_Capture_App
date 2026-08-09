import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, SectionLabel } from '../components/ui';
import { discardCapture } from '../lib/capture';
import { imageFile } from '../lib/storage';
import { invalidateThumb } from '../lib/thumbs';
import {
  CONSENT_HINT,
  CONSENT_VALUES,
  Consent,
  OTHER_PLATE_TYPES,
  PHOTO_TAGS,
  PLATE_MAX_LEN,
  PLATE_RE,
  PRIMARY_PLATE_TYPES,
  PlateType,
  TAG_LABEL,
  Tag,
} from '../spec';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';
import { CaptureRecord, PendingCapture } from '../types';

type Mode =
  | { type: 'new'; pending: PendingCapture }
  | { type: 'edit'; record: CaptureRecord };

/** §3.3 — amber while incomplete, green at exactly LLLDDD, red on a clear violation. */
type PlateState = 'empty' | 'incomplete' | 'valid' | 'violation';

function plateState(plate: string): PlateState {
  if (!plate) return 'empty';
  if (PLATE_RE.test(plate)) return 'valid';
  for (let i = 0; i < plate.length; i++) {
    const ch = plate[i];
    const isLetter = ch >= 'A' && ch <= 'Z';
    const isDigit = ch >= '0' && ch <= '9';
    if (i < 3 ? !isLetter : !isDigit) return 'violation';
  }
  return plate.length > PLATE_MAX_LEN ? 'violation' : 'incomplete';
}

export default function LabelScreen({
  mode,
  onDone,
  onRetake,
}: {
  mode: Mode;
  /** Called after save / discard / delete. `carriedPlate` survives a Retake. */
  onDone: () => void;
  onRetake?: (carriedPlate: string) => void;
}) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);

  const seed = mode.type === 'new' ? null : mode.record;
  const kind = mode.type === 'new' ? mode.pending.kind : (seed?.kind ?? 'testset');
  const filename = mode.type === 'new' ? mode.pending.filename : seed!.filename;
  const uri = mode.type === 'new' ? mode.pending.uri : imageFile(kind, filename).uri;

  const [plate, setPlate] = useState(
    (mode.type === 'new' ? (mode.pending.carriedPlate ?? '') : (seed?.plate ?? '')).toUpperCase()
  );
  const [plateType, setPlateType] = useState<PlateType>(seed?.plate_type ?? 'particular');
  const [photoTags, setPhotoTags] = useState<Tag[]>(
    (seed?.tags ?? []).filter((t) => (PHOTO_TAGS as readonly string[]).includes(t))
  );
  const [consent, setConsent] = useState<Consent>(seed?.consent ?? store.consent);
  const [note, setNote] = useState(seed?.note ?? '');
  const [showOtherTypes, setShowOtherTypes] = useState(
    !!seed?.plate_type && OTHER_PLATE_TYPES.includes(seed.plate_type)
  );
  const [showConsent, setShowConsent] = useState(false);
  const [zoom, setZoom] = useState(false);

  const plateDisabled = plateType === 'non_plate';
  const plateRequired = plateType === 'particular';
  const state = plateState(plate);

  const stickyTags = mode.type === 'new'
    ? mode.pending.stickyTags
    : (seed?.tags ?? []).filter((t) => t === 'night' || t === 'flash');

  const borderColor = useMemo(() => {
    if (plateDisabled) return C.border;
    if (state === 'valid') return C.ok;
    if (state === 'violation') return C.bad;
    if (state === 'incomplete') return C.warn;
    return plateRequired ? C.warn : C.border;
  }, [plateDisabled, plateRequired, state]);

  const save = () => {
    if (plateRequired && !PLATE_RE.test(plate)) {
      Alert.alert(
        'Plate does not match LLLDDD',
        `"${plate || '(empty)'}" will be rejected on import for plate_type "particular". ` +
          'Fix it, or change the type.'
      );
      return;
    }

    const tags = [...new Set([...stickyTags, ...photoTags])].sort();
    const record: CaptureRecord = {
      schema: 1,
      filename,
      kind,
      // Omitted when unreadable or not applicable (§2.4).
      plate: plateDisabled || !plate ? undefined : plate,
      plate_type: plateType,
      tags,
      consent,
      session: mode.type === 'new' ? mode.pending.session : (seed?.session ?? store.session),
      captured_at: mode.type === 'new' ? mode.pending.capturedAt : seed?.captured_at,
      image_width: mode.type === 'new' ? mode.pending.width : seed?.image_width,
      image_height: mode.type === 'new' ? mode.pending.height : seed?.image_height,
      device: mode.type === 'new' ? store.device : (seed?.device ?? store.device),
      app_version: mode.type === 'new' ? store.appVersion : (seed?.app_version ?? store.appVersion),
      note: note.trim() || undefined,
    };

    store.save(record);
    if (consent !== store.consent) store.setConsent(consent);
    onDone();
  };

  const discard = () => {
    Alert.alert('Discard this photo?', 'The image file is deleted. Nothing is written.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          discardCapture(kind, filename);
          onDone();
        },
      },
    ]);
  };

  const deleteRecord = () => {
    Alert.alert(
      'Delete this capture?',
      'A tombstone line is appended. The image file stays on disk; the importer ignores both.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            store.tombstone(filename);
            invalidateThumb(filename);
            onDone();
          },
        },
      ]
    );
  };

  const warnings = mode.type === 'new' ? mode.pending.warnings : [];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: C.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{
          padding: S.pad,
          paddingTop: insets.top + 8,
          paddingBottom: 24,
          gap: S.gap,
        }}
        keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setZoom(true)}>
          <Image source={{ uri }} style={styles.preview} resizeMode="cover" />
          <Text style={styles.meta}>
            {filename} · {mode.type === 'new' ? mode.pending.width : seed?.image_width}×
            {mode.type === 'new' ? mode.pending.height : seed?.image_height} · tap to zoom
          </Text>
        </Pressable>

        {warnings.map((w) => (
          <View key={w} style={styles.warning}>
            <Text style={styles.warningText}>{w}</Text>
          </View>
        ))}

        <View>
          <SectionLabel>Plate</SectionLabel>
          <View style={[styles.inputWrap, { borderColor }]}>
            <TextInput
              ref={inputRef}
              value={plate}
              onChangeText={(t) => setPlate(t.toUpperCase().replace(/\s/g, ''))}
              editable={!plateDisabled}
              // §3.3 — iOS will happily "fix" ABC123 unless all of this is off.
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
              textContentType="none"
              importantForAutofill="no"
              keyboardAppearance="dark"
              autoFocus={mode.type === 'new'}
              maxLength={10}
              placeholder={plateDisabled ? 'n/a' : 'ABC123'}
              placeholderTextColor={C.faint}
              returnKeyType="done"
              onSubmitEditing={save}
              style={styles.input}
            />
            <Text style={[styles.tick, { color: borderColor }]}>
              {plateDisabled ? '–' : state === 'valid' ? '✓' : state === 'violation' ? '✕' : '…'}
            </Text>
          </View>
          {plateRequired && state !== 'valid' ? (
            <Text style={styles.hint}>Required as LLLDDD for particular.</Text>
          ) : !plateRequired && !plateDisabled ? (
            <Text style={styles.hint}>Optional — leave empty if unreadable. No format check.</Text>
          ) : null}
        </View>

        <View>
          <SectionLabel>Type</SectionLabel>
          <View style={styles.chipRow}>
            {PRIMARY_PLATE_TYPES.map((t) => (
              <Chip
                key={t}
                label={t}
                active={plateType === t}
                tone="accent"
                onPress={() => setPlateType(t)}
              />
            ))}
            <Chip
              label={showOtherTypes ? 'other ▴' : 'other…'}
              onPress={() => setShowOtherTypes((v) => !v)}
            />
          </View>
          {showOtherTypes && (
            <View style={[styles.chipRow, { marginTop: 8 }]}>
              {OTHER_PLATE_TYPES.map((t) => (
                <Chip
                  key={t}
                  label={t}
                  compact
                  active={plateType === t}
                  tone="accent"
                  onPress={() => setPlateType(t)}
                />
              ))}
            </View>
          )}
        </View>

        <View>
          <SectionLabel>This plate</SectionLabel>
          <View style={styles.chipRow}>
            {PHOTO_TAGS.map((tag) => (
              <Chip
                key={tag}
                label={TAG_LABEL[tag]}
                active={photoTags.includes(tag)}
                tone="accent"
                onPress={() =>
                  setPhotoTags((prev) =>
                    prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                  )
                }
              />
            ))}
          </View>
          {stickyTags.length > 0 && (
            <Text style={styles.hint}>sticky: {stickyTags.join(', ')}</Text>
          )}
        </View>

        <View>
          <SectionLabel>Consent</SectionLabel>
          <Pressable onPress={() => setShowConsent((v) => !v)} style={styles.select}>
            <Text style={styles.selectText}>{consent}</Text>
            <Text style={styles.selectChevron}>{showConsent ? '▴' : '▾'}</Text>
          </Pressable>
          {showConsent && (
            <Card style={{ marginTop: 8, padding: 8 }}>
              {CONSENT_VALUES.map((value) => (
                <Pressable
                  key={value}
                  onPress={() => {
                    setConsent(value);
                    setShowConsent(false);
                  }}
                  style={styles.consentOption}>
                  <Text
                    style={[
                      styles.consentValue,
                      value === consent && { color: C.accent, fontWeight: '700' },
                    ]}>
                    {value}
                  </Text>
                  <Text style={styles.consentHint}>{CONSENT_HINT[value]}</Text>
                </Pressable>
              ))}
            </Card>
          )}
        </View>

        <View>
          <SectionLabel>Note (optional)</SectionLabel>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="anything odd"
            placeholderTextColor={C.faint}
            keyboardAppearance="dark"
            style={[styles.input, styles.noteInput]}
          />
        </View>

        <View style={styles.actions}>
          {mode.type === 'new' ? (
            <>
              <Button
                title="Retake"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  discardCapture(kind, filename);
                  onRetake?.(plate);
                }}
              />
              <Button title="Discard" variant="danger" style={{ flex: 1 }} onPress={discard} />
            </>
          ) : (
            <>
              <Button title="Cancel" variant="secondary" style={{ flex: 1 }} onPress={onDone} />
              <Button title="Delete" variant="danger" style={{ flex: 1 }} onPress={deleteRecord} />
            </>
          )}
        </View>
        <Button title={mode.type === 'new' ? 'SAVE & NEXT' : 'SAVE CORRECTION'} onPress={save} />
      </ScrollView>

      <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
        <Pressable style={styles.zoomBackdrop} onPress={() => setZoom(false)}>
          <Image source={{ uri }} style={styles.zoomImage} resizeMode="contain" />
          <Text style={styles.zoomHint}>tap to close</Text>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  preview: {
    width: '100%',
    height: 180,
    borderRadius: S.radius,
    backgroundColor: C.panelAlt,
  },
  meta: {
    color: C.faint,
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  warning: {
    backgroundColor: 'rgba(245,181,68,0.12)',
    borderWidth: 1,
    borderColor: C.warn,
    borderRadius: S.radius,
    padding: 10,
  },
  warningText: { color: C.warn, fontSize: 12, lineHeight: 17 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: S.radius,
    backgroundColor: C.panel,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    color: C.text,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 6,
    paddingVertical: 14,
  },
  tick: { fontSize: 22, fontWeight: '800', marginLeft: 8 },
  hint: { color: C.faint, fontSize: 12, marginTop: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  selectText: { color: C.text, fontSize: 15, fontWeight: '600' },
  selectChevron: { color: C.dim, fontSize: 14 },
  consentOption: { paddingVertical: 9, paddingHorizontal: 8 },
  consentValue: { color: C.text, fontSize: 15 },
  consentHint: { color: C.faint, fontSize: 11, marginTop: 2 },
  noteInput: {
    fontSize: 15,
    fontWeight: '400',
    letterSpacing: 0,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
    backgroundColor: C.panel,
    paddingHorizontal: 14,
  },
  actions: { flexDirection: 'row', gap: S.gap },
  zoomBackdrop: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  zoomImage: { width: '100%', height: '85%' },
  zoomHint: { color: C.faint, fontSize: 12, marginTop: 12 },
});
