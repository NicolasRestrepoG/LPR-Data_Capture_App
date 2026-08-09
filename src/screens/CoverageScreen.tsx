import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Header, Row, SectionLabel } from '../components/ui';
import { CharCounts } from '../lib/coverage';
import { CHARSET, CHAR_TARGET, DIGITS, GOALS, Kind, LETTERS } from '../spec';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';

export default function CoverageScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const testset = store.slices('testset');

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
      <Header title="Coverage" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: S.pad, paddingBottom: insets.bottom + 32, gap: S.gap }}>
        <CharGrid kind="testset" counts={store.coverage.counts.testset} />
        <CharGrid kind="close_ups" counts={store.coverage.counts.close_ups} />

        <Card>
          <SectionLabel>Slices · testset</SectionLabel>
          <Row
            label="night"
            value={`${pct(testset.nightShare)}  ${flag(testset.nightShare >= GOALS.nightShare)} (≥15%)`}
            tone={testset.nightShare >= GOALS.nightShare ? 'ok' : 'bad'}
          />
          <Row
            label="yaw > 10°"
            value={`${pct(testset.yawShare)}  ${flag(testset.yawShare >= GOALS.yawShare)} (≥25%)`}
            tone={testset.yawShare >= GOALS.yawShare ? 'ok' : 'bad'}
          />
          <Row
            label="flash / night"
            value={`${pct(testset.flashShareOfNight)}  (~15%)`}
            tone={testset.flashShareOfNight >= GOALS.flashShareOfNight ? 'ok' : 'warn'}
          />
          <Row
            label="negatives"
            value={`${testset.negatives}  ${flag(testset.negatives >= GOALS.negatives)} (≥40)`}
            tone={testset.negatives >= GOALS.negatives ? 'ok' : 'bad'}
          />
          <Row
            label="particular"
            value={`${testset.particular}  ${flag(testset.particular >= GOALS.particular)} (≥200)`}
            tone={testset.particular >= GOALS.particular ? 'ok' : 'bad'}
          />
          <Row
            label="needs attention"
            value={String(testset.unlabelled)}
            tone={testset.unlabelled === 0 ? 'ok' : 'warn'}
          />
        </Card>

        <Text style={styles.footnote}>
          Q, W and X are rare in Colombian series and will be the last to fill. Expect to hunt for
          them specifically, and to top up from Platesmania close-ups.
        </Text>
      </ScrollView>
    </View>
  );
}

function CharGrid({ kind, counts }: { kind: Kind; counts: CharCounts }) {
  const target = CHAR_TARGET[kind];
  const done = CHARSET.filter((c) => counts[c] >= target).length;
  return (
    <Card>
      <SectionLabel>
        {kind === 'testset' ? 'Test set' : 'Close-ups'} — every char ≥ {target} · {done}/
        {CHARSET.length} met
      </SectionLabel>
      <View style={styles.grid}>
        {LETTERS.map((ch) => (
          <Cell key={ch} char={ch} count={counts[ch]} target={target} />
        ))}
      </View>
      <View style={[styles.grid, { marginTop: 6 }]}>
        {DIGITS.map((ch) => (
          <Cell key={ch} char={ch} count={counts[ch]} target={target} />
        ))}
      </View>
    </Card>
  );
}

function Cell({ char, count, target }: { char: string; count: number; target: number }) {
  const color = count === 0 ? C.bad : count < target ? C.warn : C.ok;
  return (
    <View style={[styles.cell, { borderColor: color }]}>
      <Text style={[styles.cellChar, { color }]}>{char}</Text>
      <Text style={[styles.cellCount, { color }]}>{count}</Text>
    </View>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const flag = (ok: boolean) => (ok ? '✓' : '✗');

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    width: 40,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
  },
  cellChar: { fontSize: 14, fontWeight: '800' },
  cellCount: { fontSize: 12, fontVariant: ['tabular-nums'] },
  footnote: { color: C.faint, fontSize: 12, lineHeight: 17 },
});
