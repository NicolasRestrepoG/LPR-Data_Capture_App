import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';

import { C, S } from '../theme';

export function Chip({
  label,
  active,
  onPress,
  tone = 'default',
  compact,
  disabled,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  tone?: 'default' | 'accent';
  compact?: boolean;
  disabled?: boolean;
}) {
  const accent = tone === 'accent' ? C.accent : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.chipCompact,
        active && { backgroundColor: accent, borderColor: accent },
        disabled && { opacity: 0.35 },
        pressed && !disabled && { opacity: 0.7 },
      ]}>
      <Text
        style={[
          styles.chipText,
          compact && { fontSize: 13 },
          active && { color: C.bg, fontWeight: '700' },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    variant === 'primary' ? C.accent : variant === 'danger' ? 'transparent' : C.panelAlt;
  const fg = variant === 'primary' ? C.bg : variant === 'danger' ? C.bad : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        variant === 'danger' && { borderWidth: 1, borderColor: C.bad },
        (disabled || busy) && { opacity: 0.4 },
        pressed && { opacity: 0.75 },
        style,
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function SectionLabel({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.sectionLabel, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'ok' | 'warn' | 'bad';
}) {
  const color = tone === 'ok' ? C.ok : tone === 'warn' ? C.warn : tone === 'bad' ? C.bad : C.text;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  );
}

export function Header({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

export const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.panelAlt,
  },
  chipCompact: { paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { color: C.text, fontSize: 15, fontWeight: '600' },
  button: {
    paddingVertical: 15,
    borderRadius: S.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.4 },
  sectionLabel: {
    color: C.dim,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: C.panel,
    borderRadius: S.radius,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.pad,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowLabel: { color: C.dim, fontSize: 15 },
  rowValue: { color: C.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: S.pad,
    paddingBottom: 12,
  },
  back: { width: 70 },
  backText: { color: C.accent, fontSize: 17 },
  headerTitle: { flex: 1, textAlign: 'center', color: C.text, fontSize: 17, fontWeight: '700' },
  headerRight: { width: 70, alignItems: 'flex-end' },
});
