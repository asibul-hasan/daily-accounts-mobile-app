import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { pluralize } from '@/utils/format';
import i18n from '@/i18n';
import type { PeriodType } from './periodUtils';

interface PeriodTabsProps {
  period: PeriodType;
  onChangePeriod: (period: PeriodType) => void;
  periodLabel: string;
  transactionCount: number;
  onPrev: () => void;
  onNext: () => void;
  language?: 'en' | 'bn';
}

const PERIOD_OPTIONS: { key: PeriodType; i18nKey: string }[] = [
  { key: 'today', i18nKey: 'today' },
  { key: 'week', i18nKey: 'week' },
  { key: 'month', i18nKey: 'month' },
  { key: 'year', i18nKey: 'year' },
];

export function PeriodTabs({
  period,
  onChangePeriod,
  periodLabel,
  transactionCount,
  onPrev,
  onNext,
  language = 'en',
}: PeriodTabsProps) {
  const countLabel =
    language === 'bn'
      ? transactionCount === 1
        ? i18n.t('transactionCountOne')
        : i18n.t('transactionCount', { count: transactionCount })
      : pluralize(transactionCount, 'transaction');

  return (
    <View style={styles.container}>
      <View style={styles.tabsRow}>
        {PERIOD_OPTIONS.map((opt) => {
          const active = opt.key === period;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onChangePeriod(opt.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.tab,
                active ? styles.tabActive : styles.tabInactive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  active ? styles.tabTextActive : styles.tabTextInactive,
                ]}
                numberOfLines={1}
              >
                {i18n.t(opt.i18nKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.navigatorRow}>
        <Pressable
          onPress={onPrev}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Previous period"
          style={({ pressed }) => [styles.arrowBtn, pressed && styles.arrowPressed]}
        >
          <Feather name="chevron-left" size={18} color={colors.textSecondary} />
        </Pressable>

        <Text style={styles.infoText} numberOfLines={1}>
          {`${periodLabel} · ${countLabel}`}
        </Text>

        <Pressable
          onPress={onNext}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Next period"
          style={({ pressed }) => [styles.arrowBtn, pressed && styles.arrowPressed]}
        >
          <Feather name="chevron-right" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  tabActive: {
    backgroundColor: colors.accent,
  },
  tabInactive: {
    backgroundColor: colors.raised,
  },
  pressed: {
    opacity: 0.85,
  },
  tabText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
  tabTextActive: {
    color: colors.white,
  },
  tabTextInactive: {
    color: colors.textSecondary,
  },
  navigatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowPressed: {
    opacity: 0.75,
  },
  infoText: {
    flex: 1,
    textAlign: 'center',
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    paddingHorizontal: spacing.sm,
  },
});
