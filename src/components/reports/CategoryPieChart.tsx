import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { PieChart, type pieDataItem } from 'react-native-gifted-charts';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getCategoryByKey } from '@/constants/categories';
import { formatMoney, formatMoneyCompact } from '@/utils/format';
import { Card } from '@/components/ui';
import i18n from '@/i18n';
import type { CategorySummary } from '@/types';
import { MONO_FONT } from './periodUtils';

interface CategoryPieChartProps {
  expenseBreakdown: CategorySummary[];
  incomeBreakdown: CategorySummary[];
  language?: 'en' | 'bn';
}

// Warm editorial palette suited to #F7F4EE paper ledger surfaces
const SLICE_PALETTE = [
  '#0F9488',
  '#D97706',
  '#E5484D',
  '#475569',
  '#16A34A',
  '#B45309',
  '#0369A1',
  '#7B7266',
];

export function CategoryPieChart({
  expenseBreakdown,
  incomeBreakdown,
  language = 'en',
}: CategoryPieChartProps) {
  const [activeType, setActiveType] = useState<'expense' | 'income'>('expense');

  const items = useMemo(() => {
    const source = activeType === 'expense' ? expenseBreakdown : incomeBreakdown;
    return [...source].sort((a, b) => b.total - a.total);
  }, [activeType, expenseBreakdown, incomeBreakdown]);

  const totalPaisa = useMemo(
    () => items.reduce((sum, item) => sum + item.total, 0),
    [items],
  );

  const pieData: pieDataItem[] = useMemo(
    () =>
      items.map((item, idx) => ({
        value: item.total,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      })),
    [items],
  );

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{i18n.t('categoryBreakdown')}</Text>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => setActiveType('expense')}
            style={[
              styles.toggleBtn,
              activeType === 'expense' ? styles.toggleActive : styles.toggleInactive,
            ]}
          >
            <Text
              style={[
                styles.toggleText,
                activeType === 'expense'
                  ? styles.toggleTextActive
                  : styles.toggleTextInactive,
              ]}
            >
              {i18n.t('expense')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveType('income')}
            style={[
              styles.toggleBtn,
              activeType === 'income' ? styles.toggleActive : styles.toggleInactive,
            ]}
          >
            <Text
              style={[
                styles.toggleText,
                activeType === 'income'
                  ? styles.toggleTextActive
                  : styles.toggleTextInactive,
              ]}
            >
              {i18n.t('income')}
            </Text>
          </Pressable>
        </View>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Feather name="pie-chart" size={28} color={colors.raised} />
          <Text style={styles.emptyText}>{i18n.t('noTransactions')}</Text>
        </View>
      ) : (
        <>
          <View style={styles.chartContainer}>
            <PieChart
              data={pieData}
              donut
              radius={82}
              innerRadius={52}
              innerCircleColor={colors.card}
              centerLabelComponent={() => (
                <View style={styles.centerLabel}>
                  <Text style={styles.centerType}>{i18n.t(activeType)}</Text>
                  <Text style={styles.centerAmount} numberOfLines={1}>
                    {formatMoneyCompact(totalPaisa)}
                  </Text>
                </View>
              )}
            />
          </View>

          <View style={styles.list}>
            {items.map((item, idx) => {
              const cat = getCategoryByKey(item.category);
              const name = cat
                ? language === 'bn'
                  ? cat.bn
                  : cat.en
                : item.category;
              const dotColor = SLICE_PALETTE[idx % SLICE_PALETTE.length];

              return (
                <View
                  key={item.category}
                  style={[
                    styles.listRow,
                    idx < items.length - 1 && styles.listRowBorder,
                  ]}
                >
                  <View style={styles.listLeft}>
                    <View style={[styles.dot, { backgroundColor: dotColor }]} />
                    <Text style={styles.catName} numberOfLines={1}>
                      {name}
                    </Text>
                  </View>
                  <View style={styles.listRight}>
                    <Text style={styles.amountText}>{formatMoney(item.total)}</Text>
                    <Text style={styles.percentText}>
                      {`${item.percentage.toFixed(1)}%`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.base,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  toggleBtn: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleActive: {
    backgroundColor: colors.accent,
  },
  toggleInactive: {
    backgroundColor: colors.raised,
  },
  toggleText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  toggleTextActive: {
    color: colors.white,
  },
  toggleTextInactive: {
    color: colors.textSecondary,
  },
  chartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.base,
  },
  centerLabel: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerType: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
  },
  centerAmount: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  list: {
    marginTop: spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
  },
  listRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  listLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    paddingRight: spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  catName: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  listRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  amountText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
  },
  percentText: {
    width: 48,
    textAlign: 'right',
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing['2xl'],
    gap: spacing.sm,
  },
  emptyText: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
