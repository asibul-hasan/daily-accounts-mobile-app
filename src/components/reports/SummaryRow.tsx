import React from 'react';
import { View, Text, StyleSheet, type TextStyle } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoney } from '@/utils/format';
import { Card } from '@/components/ui';
import i18n from '@/i18n';
import type { PeriodSummary } from '@/types';
import { MONO_FONT } from './periodUtils';

interface SummaryRowProps {
  summary: PeriodSummary;
}

function renderTakaFigure(
  paisa: number,
  textStyle: TextStyle | TextStyle[],
  showSign = false,
) {
  const formatted = formatMoney(paisa, showSign);
  const takaIndex = formatted.indexOf('৳');
  if (takaIndex === -1) {
    return (
      <Text style={textStyle} numberOfLines={1} adjustsFontSizeToFit>
        {formatted}
      </Text>
    );
  }
  const prefix = formatted.slice(0, takaIndex);
  const rest = formatted.slice(takaIndex + 1);
  return (
    <Text style={textStyle} numberOfLines={1} adjustsFontSizeToFit>
      {prefix}
      <Text style={styles.takaGlyph}>৳</Text>
      {rest}
    </Text>
  );
}

export function SummaryRow({ summary }: SummaryRowProps) {
  const netColor = summary.net >= 0 ? colors.income : colors.expense;

  return (
    <View style={styles.row}>
      <Card style={styles.item}>
        <Text style={styles.label} numberOfLines={1}>
          {i18n.t('income')}
        </Text>
        {renderTakaFigure(summary.income, [styles.value, { color: colors.income }])}
      </Card>

      <Card style={styles.item}>
        <Text style={styles.label} numberOfLines={1}>
          {i18n.t('expense')}
        </Text>
        {renderTakaFigure(summary.expense, [styles.value, { color: colors.expense }])}
      </Card>

      <Card style={styles.item}>
        <Text style={styles.label} numberOfLines={1}>
          {i18n.t('balance')}
        </Text>
        {renderTakaFigure(summary.net, [styles.value, { color: netColor }], summary.net !== 0)}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  item: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.base,
  },
  label: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  value: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  takaGlyph: {
    fontFamily: MONO_FONT,
    fontWeight: typography.weights.medium,
  },
});
