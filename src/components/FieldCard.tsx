import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { C, S } from '../theme';

/**
 * Guide §9. Shown on the guide screen and, more importantly, over the live
 * camera — mid-shoot it has to be reachable without unmounting the preview.
 */
export default function FieldCard() {
  return (
    <View style={styles.card}>
      <Block
        title="BEFORE PHOTO #1"
        tone={C.bad}
        lines={[
          '☐  one test shot — NOT mirrored?',
          '☐  flash off (except late in session 3)',
          '☐  1× lens, no zoom',
        ]}
      />
      <Block
        title="RHYTHM"
        lines={[
          'walk a row · one photo per car · keep going',
          '',
          'default      4–5 m, straight on',
          'every 3rd    2–3 paces to the side',
          'every 5th    back up to ~10 m',
        ]}
      />
      <Block title="EVERY 10 PHOTOS" lines={['8  normal cars', '2  odd ones (no plate / white / moto)']} />
      <Block
        title="CAN'T READ IT?"
        tone={C.warn}
        lines={['→  mark "unknown"', '    never guess']}
      />
      <Block
        title="DON'T"
        tone={C.bad}
        lines={['clean the plate · skip the ugly ones', 'zoom · shoot everything from up close']}
        last
      />
    </View>
  );
}

function Block({
  title,
  lines,
  tone,
  last,
}: {
  title: string;
  lines: string[];
  tone?: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.block, last && { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 }]}>
      <Text style={[styles.blockTitle, tone ? { color: tone } : null]}>{title}</Text>
      {lines.map((line, i) =>
        line === '' ? (
          <View key={i} style={{ height: 8 }} />
        ) : (
          <Text key={i} style={styles.line}>
            {line}
          </Text>
        )
      )}
    </View>
  );
}

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.panel,
    borderRadius: S.radius,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.pad,
  },
  block: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    paddingBottom: 12,
    marginBottom: 12,
  },
  blockTitle: {
    color: C.dim,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  line: { color: C.text, fontSize: 13, lineHeight: 20, fontFamily: mono },
});
