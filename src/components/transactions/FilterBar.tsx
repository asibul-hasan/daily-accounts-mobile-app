import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography, shadow } from '@/constants/theme';
import {
  expenseCategories,
  incomeCategories,
  getCategoryByKey,
  type Category,
} from '@/constants/categories';
import { formatMonthYear } from '@/utils/format';
import i18n from '@/i18n';

export type TypeFilter = 'all' | 'income' | 'expense';

export interface MonthFilter {
  allTime: boolean;
  year: number;
  month: number; // 0-11
}

interface FilterBarProps {
  typeFilter: TypeFilter;
  onChangeType: (type: TypeFilter) => void;
  monthFilter: MonthFilter;
  onChangeMonth: (next: MonthFilter) => void;
  categoryFilter: string; // 'all' or category key
  onChangeCategory: (categoryKey: string) => void;
  language?: 'en' | 'bn';
}

export function FilterBar({
  typeFilter,
  onChangeType,
  monthFilter,
  onChangeMonth,
  categoryFilter,
  onChangeCategory,
  language = 'en',
}: FilterBarProps) {
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const availableCategories = useMemo<Category[]>(() => {
    if (typeFilter === 'income') return incomeCategories;
    if (typeFilter === 'expense') return expenseCategories;
    return [...expenseCategories, ...incomeCategories];
  }, [typeFilter]);

  const selectedCategory =
    categoryFilter === 'all' ? undefined : getCategoryByKey(categoryFilter);
  const categoryLabel = selectedCategory
    ? language === 'bn'
      ? selectedCategory.bn
      : selectedCategory.en
    : `${i18n.t('all')} ${i18n.t('category').toLowerCase()}`;

  const shiftMonth = (delta: number) => {
    const base = new Date(monthFilter.year, monthFilter.month + delta, 1);
    onChangeMonth({
      allTime: false,
      year: base.getFullYear(),
      month: base.getMonth(),
    });
  };

  const toggleAllTime = () => {
    if (monthFilter.allTime) {
      const now = new Date();
      onChangeMonth({
        allTime: false,
        year: monthFilter.year ?? now.getFullYear(),
        month: monthFilter.month ?? now.getMonth(),
      });
    } else {
      onChangeMonth({ ...monthFilter, allTime: true });
    }
  };

  const tabs: Array<{ key: TypeFilter; label: string }> = [
    { key: 'all', label: i18n.t('all') },
    { key: 'income', label: i18n.t('income') },
    { key: 'expense', label: i18n.t('expense') },
  ];

  return (
    <View style={styles.container}>
      {/* Type tabs: All / Income / Expense */}
      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const active = typeFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChangeType(tab.key)}
              style={[styles.tab, active ? styles.tabActive : styles.tabInactive]}
            >
              <Text
                style={[
                  styles.tabText,
                  active ? styles.tabTextActive : styles.tabTextInactive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Month picker & Category dropdown */}
      <View style={styles.controlsRow}>
        <View style={styles.monthGroup}>
          <Pressable
            onPress={() => shiftMonth(-1)}
            style={styles.arrowBtn}
            accessibilityLabel="Previous month"
          >
            <Feather name="chevron-left" size={16} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            onPress={toggleAllTime}
            style={[
              styles.monthPill,
              monthFilter.allTime ? styles.monthPillAllTime : styles.monthPillActive,
            ]}
          >
            <Text
              style={[
                styles.monthText,
                monthFilter.allTime && styles.monthTextAllTime,
              ]}
              numberOfLines={1}
            >
              {monthFilter.allTime
                ? i18n.t('allTime')
                : formatMonthYear(monthFilter.year, monthFilter.month, language)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => shiftMonth(1)}
            style={styles.arrowBtn}
            accessibilityLabel="Next month"
          >
            <Feather name="chevron-right" size={16} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            onPress={toggleAllTime}
            style={[
              styles.allTimeChip,
              monthFilter.allTime && styles.allTimeChipActive,
            ]}
          >
            <Text
              style={[
                styles.allTimeText,
                monthFilter.allTime && styles.allTimeTextActive,
              ]}
            >
              {i18n.t('allTime')}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setCategoryModalOpen(true)}
          style={[
            styles.categoryBtn,
            categoryFilter !== 'all' && styles.categoryBtnActive,
          ]}
        >
          <Feather
            name={
              (selectedCategory?.icon ?? 'filter') as React.ComponentProps<
                typeof Feather
              >['name']
            }
            size={15}
            color={categoryFilter !== 'all' ? colors.white : colors.textMuted}
          />
          <Text
            style={[
              styles.categoryBtnText,
              categoryFilter !== 'all' && styles.categoryBtnTextActive,
            ]}
            numberOfLines={1}
          >
            {categoryLabel}
          </Text>
          <Feather
            name="chevron-down"
            size={15}
            color={categoryFilter !== 'all' ? colors.white : colors.textMuted}
          />
        </Pressable>
      </View>

      {/* Category dropdown modal */}
      <Modal
        visible={categoryModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCategoryModalOpen(false)}
        >
          <Pressable style={[styles.dropdownSheet, shadow.md]} onPress={() => {}}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>{i18n.t('category')}</Text>
              <Pressable onPress={() => setCategoryModalOpen(false)}>
                <Feather name="x" size={18} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView style={styles.dropdownList}>
              <Pressable
                onPress={() => {
                  onChangeCategory('all');
                  setCategoryModalOpen(false);
                }}
                style={[
                  styles.dropdownItem,
                  categoryFilter === 'all' && styles.dropdownItemActive,
                ]}
              >
                <Feather
                  name="layers"
                  size={18}
                  color={categoryFilter === 'all' ? colors.accent : colors.textMuted}
                />
                <Text
                  style={[
                    styles.dropdownItemText,
                    categoryFilter === 'all' && styles.dropdownItemTextActive,
                  ]}
                >
                  {i18n.t('all')}
                </Text>
                {categoryFilter === 'all' && (
                  <Feather name="check" size={16} color={colors.accent} />
                )}
              </Pressable>

              {availableCategories.map((cat) => {
                const selected = categoryFilter === cat.key;
                const label = language === 'bn' ? cat.bn : cat.en;
                return (
                  <Pressable
                    key={cat.key}
                    onPress={() => {
                      onChangeCategory(cat.key);
                      setCategoryModalOpen(false);
                    }}
                    style={[
                      styles.dropdownItem,
                      selected && styles.dropdownItemActive,
                    ]}
                  >
                    <Feather
                      name={cat.icon as React.ComponentProps<typeof Feather>['name']}
                      size={18}
                      color={selected ? colors.accent : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selected && styles.dropdownItemTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                    {selected && (
                      <Feather name="check" size={16} color={colors.accent} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  tabRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: colors.accent,
  },
  tabInactive: {
    backgroundColor: colors.raised,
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
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  monthGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: spacing.xs,
  },
  arrowBtn: {
    width: 30,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPill: {
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPillActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  monthPillAllTime: {
    backgroundColor: colors.raised,
  },
  monthText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  monthTextAllTime: {
    color: colors.textSecondary,
  },
  allTimeChip: {
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allTimeChipActive: {
    backgroundColor: colors.accent,
  },
  allTimeText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
  },
  allTimeTextActive: {
    color: colors.white,
  },
  categoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.raised,
    gap: spacing.xs,
    maxWidth: 140,
  },
  categoryBtnActive: {
    backgroundColor: colors.accent,
  },
  categoryBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  categoryBtnTextActive: {
    color: colors.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  dropdownSheet: {
    width: '100%',
    maxWidth: 340,
    maxHeight: 420,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  dropdownTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  dropdownList: {
    paddingVertical: spacing.xs,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    height: 44,
    gap: spacing.md,
  },
  dropdownItemActive: {
    backgroundColor: colors.accentLight,
  },
  dropdownItemText: {
    flex: 1,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  dropdownItemTextActive: {
    color: colors.accentDark,
    fontWeight: typography.weights.medium,
  },
});
