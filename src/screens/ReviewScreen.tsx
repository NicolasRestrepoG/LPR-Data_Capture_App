import React, { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, Header } from '../components/ui';
import { needsAttention } from '../lib/coverage';
import { useThumb } from '../lib/thumbs';
import { KIND_LABEL } from '../spec';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';
import { CaptureRecord } from '../types';

type Filter = 'all' | 'attention' | 'testset' | 'close_ups';

export default function ReviewScreen({
  onBack,
  onEdit,
}: {
  onBack: () => void;
  onEdit: (record: CaptureRecord) => void;
}) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<Filter>('all');

  const rows = useMemo(() => {
    switch (filter) {
      case 'attention':
        return store.records.filter(needsAttention);
      case 'testset':
        return store.records.filter((r) => r.kind === 'testset');
      case 'close_ups':
        return store.records.filter((r) => r.kind === 'close_ups');
      default:
        return store.records;
    }
  }, [filter, store.records]);

  const attentionCount = store.records.filter(needsAttention).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
      <Header title={`Review · ${rows.length}`} onBack={onBack} />
      <View style={styles.filters}>
        <Chip label="all" compact active={filter === 'all'} tone="accent" onPress={() => setFilter('all')} />
        <Chip
          label={`needs attention${attentionCount ? ` (${attentionCount})` : ''}`}
          compact
          active={filter === 'attention'}
          tone="accent"
          onPress={() => setFilter('attention')}
        />
        <Chip
          label="testset"
          compact
          active={filter === 'testset'}
          tone="accent"
          onPress={() => setFilter('testset')}
        />
        <Chip
          label="close-ups"
          compact
          active={filter === 'close_ups'}
          tone="accent"
          onPress={() => setFilter('close_ups')}
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.filename}
        contentContainerStyle={{ padding: S.pad, paddingBottom: insets.bottom + 24, gap: 8 }}
        initialNumToRender={8}
        windowSize={5}
        maxToRenderPerBatch={6}
        removeClippedSubviews
        ListEmptyComponent={<Text style={styles.empty}>Nothing here yet.</Text>}
        renderItem={({ item }) => <ReviewRow record={item} onPress={() => onEdit(item)} />}
      />
    </View>
  );
}

function ReviewRow({ record, onPress }: { record: CaptureRecord; onPress: () => void }) {
  const thumb = useThumb(record.kind, record.filename);
  const attention = needsAttention(record);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, attention && styles.rowAttention, pressed && { opacity: 0.7 }]}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.plate}>
          {record.plate || '—'}{' '}
          <Text style={styles.type}>{record.plate_type ?? '?'}</Text>
        </Text>
        <Text style={styles.filename} numberOfLines={1}>
          {record.filename}
        </Text>
        <Text style={styles.tags} numberOfLines={1}>
          {KIND_LABEL[record.kind ?? 'testset'].toLowerCase()}
          {record.tags?.length ? ` · ${record.tags.join(' ')}` : ''}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: S.pad, paddingBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: S.radius,
    padding: 10,
  },
  rowAttention: { borderColor: C.warn },
  thumb: { width: 72, height: 54, borderRadius: 6, backgroundColor: C.panelAlt },
  plate: { color: C.text, fontSize: 17, fontWeight: '800', letterSpacing: 1.5 },
  type: { color: C.dim, fontSize: 12, fontWeight: '600', letterSpacing: 0 },
  filename: { color: C.faint, fontSize: 11 },
  tags: { color: C.dim, fontSize: 11 },
  chevron: { color: C.faint, fontSize: 22 },
  empty: { color: C.faint, textAlign: 'center', marginTop: 40 },
});
