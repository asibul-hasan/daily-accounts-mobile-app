import React, { useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, radius, typography, shadow } from '@/constants/theme';
import { formatMonthYear } from '@/utils/format';
import { useDashboardStore, useSettingsStore } from '@/store';
import { EmptyState, IconButton } from '@/components/ui';
import i18n from '@/i18n';
import SummaryCards from '@/components/dashboard/SummaryCards';
import BudgetBanner from '@/components/dashboard/BudgetBanner';
import RecentList from '@/components/dashboard/RecentList';

export default function DashboardScreen() {
  const router = useRouter();
  const {
    recentTransactions,
    monthSummary,
    loading,
    currentYear,
    currentMonth,
    reload,
  } = useDashboardStore();
  const language = useSettingsStore((s) => s.language);
  const monthlyBudgetPaisa = useSettingsStore((s) => s.monthlyBudgetPaisa);
  const warnPercent = useSettingsStore((s) => s.warnPercent);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const monthLabel = formatMonthYear(currentYear, currentMonth, language);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerSide} />
          <View style={styles.headerCenter}>
            <Text style={styles.appTitle}>{i18n.t('appName')}</Text>
            <Text style={styles.monthLabel}>{monthLabel}</Text>
          </View>
          <View style={styles.headerRight}>
            <IconButton
              icon="search"
              size={18}
              color={colors.textMuted}
              accessibilityLabel={i18n.t('search')}
              onPress={() => router.push('/search')}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        ) : (
          <>
            {/* Income, Expense, and Balance cards */}
            <SummaryCards
              incomePaisa={monthSummary.income}
              expensePaisa={monthSummary.expense}
            />

            {/* Budget banner */}
            {monthlyBudgetPaisa > 0 && (
              <View style={styles.section}>
                <BudgetBanner
                  expensePaisa={monthSummary.expense}
                  monthlyBudgetPaisa={monthlyBudgetPaisa}
                  warnPercent={warnPercent}
                />
              </View>
            )}

            {/* Recent transactions or empty state */}
            {recentTransactions.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>
                    {i18n.t('recentTransactions')}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => router.push('/transactions')}
                  >
                    <Text style={styles.seeAll}>{i18n.t('seeAll')}</Text>
                  </TouchableOpacity>
                </View>
                <RecentList transactions={recentTransactions} />
              </View>
            ) : (
              <View style={styles.emptyWrapper}>
                <EmptyState
                  icon="inbox"
                  title={i18n.t('noTransactions')}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Floating action button */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={i18n.t('addTransaction')}
        onPress={() => router.push('/(modals)/add-transaction')}
      >
        <Feather name="plus" size={24} color={colors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const FAB_SIZE = 56;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing['5xl'] + spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  headerSide: {
    width: 44,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  appTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  monthLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: 2,
  },
  headerRight: {
    width: 44,
    alignItems: 'flex-end',
  },
  loadingContainer: {
    paddingVertical: spacing['5xl'],
    alignItems: 'center',
  },
  section: {
    marginTop: spacing.base,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  seeAll: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.accent,
  },
  emptyWrapper: {
    marginTop: spacing.lg,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.lg,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.md,
  },
});
