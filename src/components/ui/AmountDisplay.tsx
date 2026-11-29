import React from 'react';
import { Platform, Text, StyleSheet, type TextStyle } from 'react-native';
import { colors, typography } from '@/constants/theme';
import { formatMoney } from '@/utils';

type AmountType = 'income' | 'expense' | 'neutral';
type AmountSize = 'sm' | 'base' | 'lg' | 'xl';

interface AmountDisplayProps {
  paisa: number;
  type?: AmountType;
  /** Show +/− sign prefix. */
  showSign?: boolean;
  size?: AmountSize;
  style?: TextStyle;
}

export function AmountDisplay({
  paisa,
  type = 'neutral',
  showSign = false,
  size = 'base',
  style,
}: AmountDisplayProps) {
  const formatted = formatMoney(paisa, showSign);

  return (
    <Text
      style={[
        styles.amount,
        typeStyles[type],
        sizeStyles[size],
        style,
      ]}
      numberOfLines={1}
    >
      {formatted}
    </Text>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const styles = StyleSheet.create({
  amount: {
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
    fontFamily: monoFont,
  },
});

const typeStyles = StyleSheet.create({
  income: { color: colors.income },
  expense: { color: colors.expense },
  neutral: { color: colors.textPrimary },
});

const sizeStyles = StyleSheet.create({
  sm: { fontSize: typography.sizes.sm },
  base: { fontSize: typography.sizes.base },
  lg: { fontSize: typography.sizes.lg },
  xl: { fontSize: typography.sizes.xl },
});
