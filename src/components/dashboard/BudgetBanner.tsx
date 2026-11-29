import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoney } from '@/utils/format';
import { Card, ProgressBar } from '@/components/ui';
import i18n from '@/i18n';

interface BudgetBannerProps {
  expensePaisa: number;
  monthlyBudgetPaisa: number;
  warnPercent: number;
}

export default function BudgetBanner({
  expensePaisa,
  monthlyBudgetPaisa,
  warnPercent,
}: BudgetBannerProps) {
  if (monthlyBudgetPaisa <= 0) return null;

  const percent = Math.round((expensePaisa / monthlyBudgetPaisa) * 100);
  const exceeded = percent >= 100;
  const warned = percent >= warnPercent;

  const statusColor = exceeded
    ? colors.expense
    : warned
      ? '#D97706'
      : colors.accent;

  const statusText = exceeded
    ? i18n.t('budgetExceeded')
    : i18n.t('budgetUsed', { percent });

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.label}>{i18n.t('budget')}</Text>
        <Text style={[styles.percent, { color: statusColor }]}>{percent}%</Text>
      </View>

      <ProgressBar
        current={expensePaisa}
        total={monthlyBudgetPaisa}
        warnPercent={warnPercent}
        style={styles.bar}
      />

      <View style={styles.footer}>
        <Text style={styles.statusText}>{statusText}</Text>
        <Text style={styles.budgetAmount}>
          {formatMoney(expensePaisa)} / {formatMoney(monthlyBudgetPaisa)}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
  percent: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  bar: {
    marginBottom: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    flex: 1,
  },
  budgetAmount: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
