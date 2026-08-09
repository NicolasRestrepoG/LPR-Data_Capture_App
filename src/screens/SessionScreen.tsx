import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, Row, SectionLabel } from '../components/ui';
import { DEVICE_SLOTS, GOALS } from '../spec';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';
import { clockHHMM } from '../lib/time';

export default function SessionScreen({
  onStart,
  onCoverage,
  onReview,
  onExport,
  onGuide,
}: {
  onStart: () => void;
  onCoverage: () => void;
  onReview: () => void;
  onExport: () => void;
  onGuide: () => void;
}) {
  const store = useStore();
  const insets = useSafeAreaInsets();

  const thisSession = useMemo(() => {
    const rows = store.records.filter((r) => r.session === store.session);
    return {
      testset: rows.filter((r) => r.kind === 'testset').length,
      closeUps: rows.filter((r) => r.kind === 'close_ups').length,
    };
  }, [store.records, store.session]);

  const testset = store.slices('testset');
  const closeUps = store.slices('close_ups');

  const startedAt = store.sessionStartedAt(store.session);
  const startedLabel = startedAt ? clockHHMM(new Date(startedAt)) : '—';

  const tone = (value: number, target: number) =>
    value >= target ? ('ok' as const) : value > 0 ? ('warn' as const) : ('bad' as const);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{
        padding: S.pad,
        paddingTop: insets.top + S.pad,
        paddingBottom: insets.bottom + 32,
        gap: S.gap,
      }}>
      <View>
        <Text style={styles.title}>ALPR Capture</Text>
        <Text style={styles.subtitle}>
          {store.device} · v{store.appVersion}
        </Text>
      </View>

      <Card>
        <SectionLabel>Session</SectionLabel>
        <View style={styles.chipRow}>
          {store.sessions.map((s) => (
            <Chip
              key={s}
              label={s}
              active={s === store.session}
              tone="accent"
              onPress={() => store.setSession(s)}
            />
          ))}
          <Chip label="+" onPress={() => store.addSession()} />
        </View>
        <Text style={styles.note}>
          Sessions must be distinct occasions — different hours, ideally different days. Three
          minimum, at least one after dark.
        </Text>
      </Card>

      <Card>
        <SectionLabel>Device slot</SectionLabel>
        <View style={styles.chipRow}>
          {DEVICE_SLOTS.map((slot) => (
            <Chip
              key={slot}
              label={`phone ${slot}`}
              active={slot === store.deviceSlot}
              tone="accent"
              onPress={() => store.setDeviceSlot(slot)}
            />
          ))}
        </View>
        <Text style={styles.note}>
          Only matters when more than one phone is shooting. Each slot owns a separate block of
          filename numbers, so two phones never produce the same filename and the folders merge
          cleanly. Give every phone a different slot before the first shot.
        </Text>
        <Text style={[styles.note, { marginTop: 6, color: store.slotExhausted ? C.bad : C.faint }]}>
          next filename: {store.session}_…_{String(store.peekSeq).padStart(4, '0')}.jpg
          {store.slotExhausted ? '  — this slot is full, switch to a higher one' : ''}
        </Text>
      </Card>

      <Card>
        <SectionLabel>This session · {store.session}</SectionLabel>
        <Row label="testset" value={String(thisSession.testset)} />
        <Row label="close-ups" value={String(thisSession.closeUps)} />
        <Row label="started" value={startedLabel} />
      </Card>

      <Card>
        <SectionLabel>All sessions</SectionLabel>
        <Row
          label="testset"
          value={`${testset.total} / ${GOALS.testsetTotal}`}
          tone={tone(testset.total, GOALS.testsetTotal)}
        />
        <Row
          label="positives"
          value={`${testset.particular} / ${GOALS.particular}`}
          tone={tone(testset.particular, GOALS.particular)}
        />
        <Row
          label="negatives"
          value={`${testset.negatives} / ${GOALS.negatives}`}
          tone={tone(testset.negatives, GOALS.negatives)}
        />
        <Row
          label="close-ups"
          value={`${closeUps.total} / ${GOALS.closeUps}`}
          tone={tone(closeUps.total, GOALS.closeUps)}
        />
      </Card>

      <Button title="START SHOOTING" onPress={onStart} />

      <View style={styles.actions}>
        <Button title="Coverage" variant="secondary" onPress={onCoverage} style={{ flex: 1 }} />
        <Button title="Review" variant="secondary" onPress={onReview} style={{ flex: 1 }} />
      </View>
      <View style={styles.actions}>
        <Button title="Export" variant="secondary" onPress={onExport} style={{ flex: 1 }} />
        <Button title="Shooting guide" variant="secondary" onPress={onGuide} style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { color: C.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: C.faint, fontSize: 13, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { color: C.faint, fontSize: 12, lineHeight: 17, marginTop: 12 },
  actions: { flexDirection: 'row', gap: S.gap },
});
