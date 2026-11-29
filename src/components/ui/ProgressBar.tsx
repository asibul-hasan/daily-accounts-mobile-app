import React from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

const WARN_COLOR = '#D97706';

interface ProgressBarProps {
  /** Current value in the same unit as total. */
  current: number;
  /** Total (100%) value. */
  total: number;
  /** Percentage threshold to show yellow warning. Default 80. */
  warnPercent?: number;
  style?: ViewStyle;
}

export function ProgressBar({
  current,
  total,
  warnPercent = 80,
  style,
}: ProgressBarProps) {
  const percent = total > 0 ? (current / total) * 100 : 0;
  const clampedWidth = Math.max(0, Math.min(percent, 100));

  const fillVariantStyle =
    percent >= 100
      ? styles.fillOver
      : percent >= warnPercent
        ? styles.fillWarn
        : styles.fillNormal;

  return (
    <View style={[styles.track, style]}>
      <View
        style={[
          styles.fill,
          fillVariantStyle,
          { width: `${clampedWidth}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: spacing.sm,
    backgroundColor: colors.raised,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.sm,
  },
  fillNormal: {
    backgroundColor: colors.accent,
  },
  fillWarn: {
    backgroundColor: WARN_COLOR,
  },
  fillOver: {
    backgroundColor: colors.expense,
  },
});
