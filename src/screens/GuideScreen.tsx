import React, { useCallback, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import FieldCard from '../components/FieldCard';
import { Header } from '../components/ui';
import { Block, GUIDE, GUIDE_HEADLINE, SESSION_PLAN, Section } from '../content/guide';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';

export default function GuideScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const [active, setActive] = useState(GUIDE[0].id);

  const jump = useCallback((id: string) => {
    const y = offsets.current[id];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    setActive(id);
  }, []);

  // The guide says to keep §2 and §9 open while shooting, so they lead the bar.
  const chips = [...GUIDE].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
      <Header title="Shooting guide" onBack={onBack} />

      <View style={styles.chipBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {chips.map((section) => (
            <Pressable
              key={section.id}
              onPress={() => jump(section.id)}
              style={({ pressed }) => [
                styles.chip,
                active === section.id && styles.chipActive,
                pressed && { opacity: 0.7 },
              ]}>
              <Text style={[styles.chipText, active === section.id && styles.chipTextActive]}>
                {section.pinned ? '• ' : ''}
                {section.chip}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: S.pad, paddingBottom: insets.bottom + 40 }}
        scrollEventThrottle={64}>
        <Text style={styles.headline}>{GUIDE_HEADLINE}</Text>
        <Text style={styles.headlineSub}>
          Read once before you start. Keep the two dotted sections open while shooting.
        </Text>

        {GUIDE.map((section) => (
          <View
            key={section.id}
            onLayout={(e) => {
              offsets.current[section.id] = e.nativeEvent.layout.y;
            }}
            style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Text style={styles.sectionNumber}>{section.n}. </Text>
              {section.title}
            </Text>
            {section.blocks.map((block, i) => (
              <BlockView key={i} block={block} />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case 'p':
      return <Rich text={block.text} style={styles.p} />;

    case 'sub':
      return <Rich text={block.text} style={styles.sub} />;

    case 'ul':
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listRow}>
              <Text style={styles.bullet}>•</Text>
              <Rich text={item} style={[styles.p, styles.listText]} />
            </View>
          ))}
        </View>
      );

    case 'ol':
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listRow}>
              <Text style={styles.ordinal}>{i + 1}</Text>
              <Rich text={item} style={[styles.p, styles.listText]} />
            </View>
          ))}
        </View>
      );

    case 'check':
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listRow}>
              <Text style={styles.bullet}>☐</Text>
              <Rich text={item} style={[styles.p, styles.listText]} />
            </View>
          ))}
        </View>
      );

    case 'pre':
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.preWrap}>
          <Text style={styles.pre}>{block.text}</Text>
        </ScrollView>
      );

    case 'note': {
      const color = block.tone === 'bad' ? C.bad : block.tone === 'warn' ? C.warn : C.accent;
      return (
        <View style={[styles.note, { borderColor: color, backgroundColor: `${color}14` }]}>
          {block.title ? <Text style={[styles.noteTitle, { color }]}>{block.title}</Text> : null}
          <Rich text={block.text} style={styles.noteText} />
        </View>
      );
    }

    case 'dl':
      return (
        <View style={{ gap: 8, marginTop: 8 }}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.dlItem}>
              <View style={styles.dlHead}>
                <Rich text={item.term} style={styles.dlTerm} />
                {item.meta ? <Text style={styles.dlMeta}>{item.meta}</Text> : null}
              </View>
              <Rich text={item.desc} style={styles.dlDesc} />
            </View>
          ))}
        </View>
      );

    case 'sessionPlan':
      return <SessionPlan />;

    case 'fieldCard':
      return (
        <View style={{ marginTop: 10 }}>
          <FieldCard />
        </View>
      );
  }
}

/** §5's table, with the counts you actually have so far. */
function SessionPlan() {
  const store = useStore();

  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      {SESSION_PLAN.map((plan) => {
        const done = store.records.filter(
          (r) => r.session === plan.id && r.kind === plan.kind
        ).length;
        const share = Math.min(1, done / plan.target);
        const current = store.session === plan.id;
        const color = done >= plan.target ? C.ok : done > 0 ? C.accent : C.faint;

        return (
          <View key={plan.id} style={[styles.planItem, current && { borderColor: C.accent }]}>
            <View style={styles.dlHead}>
              <Text style={styles.planId}>
                {plan.id}
                {current ? '  ← current' : ''}
              </Text>
              <Text style={[styles.planCount, { color }]}>
                {done} / {plan.target}
                {plan.kind === 'close_ups' ? ' close-ups' : ''}
              </Text>
            </View>
            <View style={styles.planBarTrack}>
              <View style={[styles.planBarFill, { width: `${share * 100}%`, backgroundColor: color }]} />
            </View>
            <Text style={styles.planWhen}>
              {plan.when} · {plan.time}
            </Text>
            <Text style={styles.planFocus}>{plan.focus}</Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Minimal inline formatting: `**bold**`, `` `code` `` and *emphasis*. A markdown
 * library would be a dependency and a parser for syntax this text never uses.
 */
export function Rich({ text, style }: { text: string; style?: TextStyle | TextStyle[] }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={i} style={styles.bold}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <Text key={i} style={styles.code}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <Text key={i} style={styles.italic}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const styles = StyleSheet.create({
  chipBar: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  chipRow: { paddingHorizontal: S.pad, paddingBottom: 10, gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.panelAlt,
  },
  chipActive: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: C.bg, fontWeight: '700' },

  headline: { color: C.text, fontSize: 17, fontWeight: '700', lineHeight: 24 },
  headlineSub: { color: C.faint, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 8 },

  section: { paddingTop: 22 },
  sectionTitle: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  sectionNumber: { color: C.faint, fontWeight: '700' },

  p: { color: C.dim, fontSize: 15, lineHeight: 23, marginTop: 10 },
  sub: { color: C.text, fontSize: 15, fontWeight: '700', lineHeight: 22, marginTop: 16 },
  bold: { color: C.text, fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  code: { fontFamily: mono, fontSize: 13, color: C.accent },

  list: { marginTop: 10, gap: 8 },
  listRow: { flexDirection: 'row', gap: 10 },
  listText: { flex: 1, marginTop: 0 },
  bullet: { color: C.faint, fontSize: 15, lineHeight: 23, width: 14 },
  ordinal: {
    color: C.accent,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 23,
    width: 14,
    fontVariant: ['tabular-nums'],
  },

  preWrap: {
    marginTop: 12,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
  },
  pre: { color: C.text, fontFamily: mono, fontSize: 12, lineHeight: 19, padding: 14 },

  note: { marginTop: 12, borderWidth: 1, borderRadius: S.radius, padding: 12 },
  noteTitle: { fontSize: 13, fontWeight: '800', marginBottom: 4 },
  noteText: { color: C.text, fontSize: 14, lineHeight: 21 },

  dlItem: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
    padding: 12,
  },
  dlHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  dlTerm: { color: C.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  dlMeta: { color: C.faint, fontSize: 11 },
  dlDesc: { color: C.dim, fontSize: 14, lineHeight: 21, marginTop: 4 },

  planItem: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
    padding: 12,
  },
  planId: { color: C.text, fontSize: 16, fontWeight: '800' },
  planCount: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  planBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: C.panelAlt,
    marginTop: 8,
    overflow: 'hidden',
  },
  planBarFill: { height: 4, borderRadius: 2 },
  planWhen: { color: C.dim, fontSize: 13, marginTop: 8 },
  planFocus: { color: C.faint, fontSize: 12, marginTop: 2, lineHeight: 17 },
});

export type { Section };
