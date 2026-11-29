import React from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoney } from '@/utils';

interface SectionHeaderProps {
  /** Display date string, e.g. "Nov 24, 2026". */
  dateLabel: string;
  /** Net amount for the section in paisa. */
  netPaisa: number;
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export function SectionHeader({ dateLabel, netPaisa }: SectionHeaderProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.date}>{dateLabel}</Text>
      <Text style={[styles.net, netPaisa >= 0 ? styles.netPositive : styles.netNegative]}>
        {formatMoney(netPaisa, true)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.bg,
  },
  date: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textMuted,
  },
  net: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
    fontFamily: monoFont,
  },
  netPositive: {
    color: colors.income,
  },
  netNegative: {
    color: colors.expense,
  },
});
