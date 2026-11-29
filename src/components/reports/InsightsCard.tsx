import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { formatDate, formatMoney } from '@/utils/format';
import { Card } from '@/components/ui';
import i18n from '@/i18n';
import type { PeriodSummary, Transaction } from '@/types';
import { MONO_FONT } from './periodUtils';

interface InsightsCardProps {
  currentSummary: PeriodSummary;
  prevSummary: PeriodSummary;
  transactions: Transaction[];
  effectiveDays: number;
  prevPeriodWord: string;
  language?: 'en' | 'bn';
}

export function InsightsCard({
  currentSummary,
  prevSummary,
  transactions,
  effectiveDays,
  prevPeriodWord,
  language = 'en',
}: InsightsCardProps) {
  const highestDay = useMemo(() => {
    const totalsByDate = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      totalsByDate.set(tx.date, (totalsByDate.get(tx.date) ?? 0) + tx.amount_paisa);
    }

    let maxDate: string | null = null;
    let maxPaisa = 0;
    for (const [date, total] of totalsByDate.entries()) {
      if (total > maxPaisa) {
        maxPaisa = total;
        maxDate = date;
      }
    }

    return { date: maxDate, paisa: maxPaisa };
  }, [transactions]);

  const avgDailyPaisa = useMemo(
    () => Math.round(currentSummary.expense / Math.max(1, effectiveDays)),
    [currentSummary.expense, effectiveDays],
  );

  const comparison = useMemo(() => {
    const prev = prevSummary.expense;
    const curr = currentSummary.expense;

    if (prev === 0 && curr === 0) {
      return {
        deltaText: '0%',
        label: i18n.t('vsPrevPeriod', { change: '0%', period: prevPeriodWord }),
        color: colors.textMuted,
      };
    }

    if (prev === 0 && curr > 0) {
      return {
        deltaText: '—',
        label: i18n.t('vsPrevPeriod', { change: '—', period: prevPeriodWord }),
        color: colors.textMuted,
      };
    }

    const pct = Math.round(((curr - prev) / prev) * 100);
    const sign = pct > 0 ? '+' : '';
    const deltaText = `${sign}${pct}%`;
    const color =
      pct > 0 ? colors.expense : pct < 0 ? colors.income : colors.textMuted;

    return {
      deltaText,
      label: i18n.t('vsPrevPeriod', { change: deltaText, period: prevPeriodWord }),
      color,
    };
  }, [currentSummary.expense, prevSummary.expense, prevPeriodWord]);

  return (
    <Card>
      <View style={styles.section}>
        <Text style={styles.label}>{i18n.t('highestSpendingDay')}</Text>
        <Text style={styles.figure} numberOfLines={1} adjustsFontSizeToFit>
          {highestDay.date ? formatMoney(highestDay.paisa) : '—'}
        </Text>
        {highestDay.date && (
          <Text style={styles.sublabel}>
            {formatDate(highestDay.date, language)}
          </Text>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.section}>
        <Text style={styles.label}>{i18n.t('avgDailySpend')}</Text>
        <Text style={styles.figure} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(avgDailyPaisa)}
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.section}>
        <Text style={styles.label}>{comparison.label}</Text>
        <Text
          style={[styles.figure, { color: comparison.color }]}
          numberOfLines={1}
        >
          {comparison.deltaText}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingVertical: spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginVertical: spacing.sm,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  figure: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
  },
  sublabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
