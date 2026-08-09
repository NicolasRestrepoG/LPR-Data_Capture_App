import * as Clipboard from 'expo-clipboard';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Header, Row, SectionLabel } from '../components/ui';
import { IntegrityReport, runIntegrityCheck } from '../lib/integrity';
import { ROOT_NAME, jsonlFile, rootDir } from '../lib/storage';
import { useStore } from '../store/CaptureStore';
import { C, S } from '../theme';

export default function ExportScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    store.reload();
    setReport(runIntegrityCheck());
  }, [store]);

  useEffect(() => {
    setReport(runIntegrityCheck());
    // Deliberately runs once, on open — the check walks both image directories.
  }, []);

  /**
   * Primary transfer path: pick a destination in the Files app (On My iPhone,
   * iCloud Drive, an attached drive) and copy the whole folder there. §1 —
   * device → cable/AirDrop → Mac, nothing through third-party storage.
   */
  const exportToFiles = async () => {
    setBusy(true);
    try {
      const picked = await Directory.pickDirectoryAsync();
      if (!picked) return;
      // The picker hands back the native directory type; re-wrap it so it can
      // be used as a path root.
      const target = new Directory(picked.uri);
      const destination = new Directory(target, ROOT_NAME);
      if (destination.exists) {
        const proceed = await confirm(
          'Folder already exists',
          `"${ROOT_NAME}" is already in that location. Replace it?`
        );
        if (!proceed) return;
        destination.delete();
      }
      rootDir().copy(target);
      Alert.alert(
        'Exported',
        `alpr_capture/ copied to ${target.uri.replace(/^file:\/\//, '')}\n\n` +
          'Next: copy it into data/raw/own_photos/ and run `acquire import-captures --dry-run`.'
      );
    } catch (err) {
      Alert.alert('Export failed', err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const shareJsonl = async () => {
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing unavailable', 'This device cannot open the share sheet.');
        return;
      }
      await Sharing.shareAsync(jsonlFile().uri, {
        mimeType: 'application/json',
        UTI: 'public.plain-text',
        dialogTitle: 'captures.jsonl',
      });
    } catch (err) {
      Alert.alert('Share failed', err instanceof Error ? err.message : String(err));
    }
  };

  const copyPath = async () => {
    await Clipboard.setStringAsync(rootDir().uri.replace(/^file:\/\//, ''));
    Alert.alert('Copied', 'The on-device folder path is on the clipboard.');
  };

  const errors = report?.issues.filter((i) => i.severity === 'error') ?? [];
  const warns = report?.issues.filter((i) => i.severity === 'warn') ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
      <Header title="Export" onBack={onBack} />
      <ScrollView
        contentContainerStyle={{ padding: S.pad, paddingBottom: insets.bottom + 32, gap: S.gap }}>
        <Card>
          <SectionLabel>Integrity</SectionLabel>
          <Row label="images — testset" value={String(report?.imagesOnDisk.testset ?? 0)} />
          <Row label="images — close_ups" value={String(report?.imagesOnDisk.close_ups ?? 0)} />
          <Row label="jsonl lines" value={String(report?.jsonlLines ?? 0)} />
          <Row label="live records" value={String(report?.liveRecords ?? 0)} />
          <Row label="tombstones" value={String(report?.tombstones ?? 0)} />
          <Row
            label="problems"
            value={errors.length ? `${errors.length} error` : warns.length ? `${warns.length} warn` : 'none'}
            tone={errors.length ? 'bad' : warns.length ? 'warn' : 'ok'}
          />
        </Card>

        {report?.issues.map((issue) => (
          <Card
            key={issue.label}
            style={{ borderColor: issue.severity === 'error' ? C.bad : C.warn }}>
            <Text style={[styles.issueTitle, { color: issue.severity === 'error' ? C.bad : C.warn }]}>
              {issue.label}
              {issue.items.length ? ` · ${issue.items.length}` : ''}
            </Text>
            <Text style={styles.issueDetail}>{issue.detail}</Text>
            {issue.items.slice(0, 12).map((item) => (
              <Text key={item} style={styles.issueItem}>
                {item}
              </Text>
            ))}
            {issue.items.length > 12 && (
              <Text style={styles.issueItem}>…and {issue.items.length - 12} more</Text>
            )}
          </Card>
        ))}

        <Text style={styles.note}>
          Nothing here blocks export. `acquire import-captures` runs the same checks and is the
          authority.
        </Text>

        <Button title="Export folder to Files…" onPress={() => void exportToFiles()} busy={busy} />
        <Button title="Share captures.jsonl" variant="secondary" onPress={() => void shareJsonl()} />
        <View style={{ flexDirection: 'row', gap: S.gap }}>
          <Button title="Re-check" variant="secondary" style={{ flex: 1 }} onPress={refresh} />
          <Button title="Copy path" variant="secondary" style={{ flex: 1 }} onPress={() => void copyPath()} />
        </View>

        <Card>
          <SectionLabel>Getting it onto the Mac</SectionLabel>
          <Text style={styles.help}>
            1. “Export folder to Files…” and pick a destination — On My {Platform.OS === 'ios' ? 'iPhone' : 'Device'},
            iCloud Drive, or a plugged-in drive.{'\n'}
            2. Copy `alpr_capture/` into `data/raw/own_photos/` so you have
            `testset/`, `close_ups/` and `captures.jsonl` there.{'\n'}
            3. `acquire import-captures --dry-run`{'\n'}
            4. `acquire import-captures`{'\n'}
            5. `acquire fetch own_photos`
          </Text>
          <Text style={[styles.help, { marginTop: 10, color: C.faint }]}>
            On device: {rootDir().uri.replace(/^file:\/\//, '')}
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}

function confirm(title: string, message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Replace', style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

const styles = StyleSheet.create({
  issueTitle: { fontSize: 14, fontWeight: '800' },
  issueDetail: { color: C.dim, fontSize: 12, marginTop: 4, marginBottom: 6 },
  issueItem: { color: C.faint, fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  note: { color: C.faint, fontSize: 12, lineHeight: 17 },
  help: { color: C.dim, fontSize: 13, lineHeight: 21 },
});
