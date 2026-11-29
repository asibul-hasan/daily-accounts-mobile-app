import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BarChart as GiftedBarChart, type barDataItem } from 'react-native-gifted-charts';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoneyCompact } from '@/utils/format';
import { Card } from '@/components/ui';
import i18n from '@/i18n';
import { MONO_FONT, type BarChartGroup } from './periodUtils';

interface ReportBarChartProps {
  groups: BarChartGroup[];
}

const BAR_WIDTH = 20;
const INNER_SPACING = 12;
const GROUP_SPACING = 26;
const GROUP_LABEL_WIDTH = BAR_WIDTH * 2 + INNER_SPACING;

export function ReportBarChart({ groups }: ReportBarChartProps) {
  const hasData = useMemo(
    () => groups.some((g) => g.incomePaisa > 0 || g.expensePaisa > 0),
    [groups],
  );

  const { data, maxValue } = useMemo(() => {
    let peakTaka = 0;
    const items: barDataItem[] = [];

    for (const group of groups) {
      const incomeTaka = group.incomePaisa / 100;
      const expenseTaka = group.expensePaisa / 100;
      if (incomeTaka > peakTaka) peakTaka = incomeTaka;
      if (expenseTaka > peakTaka) peakTaka = expenseTaka;

      items.push({
        value: incomeTaka,
        frontColor: colors.chartIncome,
        spacing: INNER_SPACING,
        label: group.label,
        labelWidth: GROUP_LABEL_WIDTH,
        labelTextStyle: styles.axisLabel,
        topLabelComponent:
          group.incomePaisa > 0
            ? () => (
                <Text style={styles.topLabel} numberOfLines={1}>
                  {formatMoneyCompact(group.incomePaisa)}
                </Text>
              )
            : undefined,
      });

      items.push({
        value: expenseTaka,
        frontColor: colors.chartExpense,
        spacing: GROUP_SPACING,
        topLabelComponent:
          group.expensePaisa > 0
            ? () => (
                <Text style={styles.topLabel} numberOfLines={1}>
                  {formatMoneyCompact(group.expensePaisa)}
                </Text>
              )
            : undefined,
      });
    }

    // Leave ~20% headroom for top value labels
    const computedMax = peakTaka > 0 ? Math.ceil(peakTaka * 1.2) : 100;
    return { data: items, maxValue: computedMax };
  }, [groups]);

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{i18n.t('incomeVsExpense')}</Text>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.chartIncome }]} />
            <Text style={styles.legendText}>{i18n.t('income')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.chartExpense }]} />
            <Text style={styles.legendText}>{i18n.t('expense')}</Text>
          </View>
        </View>
      </View>

      {!hasData ? (
        <View style={styles.emptyBox}>
          <Feather name="bar-chart-2" size={28} color={colors.raised} />
          <Text style={styles.emptyText}>{i18n.t('noTransactions')}</Text>
        </View>
      ) : (
        <View style={styles.chartWrapper}>
          <GiftedBarChart
            data={data}
            barWidth={BAR_WIDTH}
            spacing={GROUP_SPACING}
            initialSpacing={spacing.sm}
            endSpacing={spacing.sm}
            maxValue={maxValue}
            noOfSections={4}
            height={180}
            barBorderTopLeftRadius={4}
            barBorderTopRightRadius={4}
            hideRules={false}
            rulesColor={colors.chartGrid}
            rulesThickness={1}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.hairline}
            xAxisLabelTextStyle={styles.axisLabel}
            yAxisTextStyle={styles.axisLabel}
            yAxisLabelWidth={52}
            formatYLabel={(label) => formatMoneyCompact(Math.round(Number(label) * 100))}
            isAnimated={false}
          />
        </View>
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
  },
  title: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
  chartWrapper: {
    paddingTop: spacing.sm,
    overflow: 'hidden',
  },
  axisLabel: {
    color: colors.chartLabel,
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  topLabel: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    color: colors.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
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
