import React from 'react';
import { View, Text, StyleSheet, Platform, type TextStyle } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoney } from '@/utils/format';
import { Card } from '@/components/ui';
import i18n from '@/i18n';

interface SummaryCardsProps {
  incomePaisa: number;
  expensePaisa: number;
}

function renderTakaAmount(
  paisa: number,
  style: TextStyle | TextStyle[],
  showSign = false,
) {
  const formatted = formatMoney(paisa, showSign);
  const takaIndex = formatted.indexOf('৳');
  if (takaIndex === -1) {
    return (
      <Text style={style} numberOfLines={1} adjustsFontSizeToFit>
        {formatted}
      </Text>
    );
  }
  const prefix = formatted.slice(0, takaIndex);
  const numberPart = formatted.slice(takaIndex + 1);

  return (
    <Text style={style} numberOfLines={1} adjustsFontSizeToFit>
      {prefix}
      <Text style={styles.takaGlyph}>৳</Text>
      {numberPart}
    </Text>
  );
}

export default function SummaryCards({
  incomePaisa,
  expensePaisa,
}: SummaryCardsProps) {
  const balance = incomePaisa - expensePaisa;
  const balanceColor = balance >= 0 ? colors.income : colors.expense;

  return (
    <View style={styles.container}>
      {/* Income + Expense row */}
      <View style={styles.row}>
        <Card style={styles.halfCard}>
          <Text style={styles.label}>{i18n.t('income')}</Text>
          {renderTakaAmount(incomePaisa, [styles.amount, { color: colors.income }])}
        </Card>
        <Card style={styles.halfCard}>
          <Text style={styles.label}>{i18n.t('expense')}</Text>
          {renderTakaAmount(expensePaisa, [styles.amount, { color: colors.expense }])}
        </Card>
      </View>

      {/* Balance card — bright moment on the screen */}
      <Card>
        <Text style={styles.label}>{i18n.t('balance')}</Text>
        {renderTakaAmount(balance, [styles.balanceAmount, { color: balanceColor }])}
      </Card>
    </View>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfCard: {
    flex: 1,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  amount: {
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  balanceAmount: {
    fontSize: typography.sizes['3xl'],
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  takaGlyph: {
    fontFamily: monoFont,
    fontWeight: typography.weights.medium,
  },
});
