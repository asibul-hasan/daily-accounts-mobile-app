import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, typography } from '@/constants/theme';
import { getCategoryBreakdown, getPeriodSummary } from '@/db';
import { useSettingsStore } from '@/store';
import { Toast } from '@/components/ui';
import i18n from '@/i18n';
import type { CategorySummary, PeriodSummary, Transaction } from '@/types';
import {
  PeriodTabs,
  SummaryRow,
  ReportBarChart,
  CategoryPieChart,
  InsightsCard,
  PdfExportButton,
  generateAndSharePdf,
  getPeriodRange,
  getTransactionsByDateRange,
  buildBarChartGroups,
  type PeriodType,
} from '@/components/reports';

const EMPTY_SUMMARY: PeriodSummary = {
  income: 0,
  expense: 0,
  net: 0,
  transactionCount: 0,
};

export default function ReportsScreen() {
  const language = useSettingsStore((s) => s.language);
  const weekStart = useSettingsStore((s) => s.weekStart);

  const [period, setPeriod] = useState<PeriodType>('month');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [summary, setSummary] = useState<PeriodSummary>(EMPTY_SUMMARY);
  const [prevSummary, setPrevSummary] = useState<PeriodSummary>(EMPTY_SUMMARY);
  const [expenseBreakdown, setExpenseBreakdown] = useState<CategorySummary[]>([]);
  const [incomeBreakdown, setIncomeBreakdown] = useState<CategorySummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    variant: 'success' | 'error';
  }>({ visible: false, message: '', variant: 'success' });

  const range = useMemo(
    () => getPeriodRange(period, offset, weekStart, language),
    [period, offset, weekStart, language],
  );

  const loadReportData = useCallback(async () => {
    setLoading(true);
    try {
      const [currSum, prevSum, expCats, incCats, txs] = await Promise.all([
        getPeriodSummary(range.startDate, range.endDate),
        getPeriodSummary(range.prevStartDate, range.prevEndDate),
        getCategoryBreakdown(range.startDate, range.endDate, 'expense'),
        getCategoryBreakdown(range.startDate, range.endDate, 'income'),
        getTransactionsByDateRange(range.startDate, range.endDate),
      ]);

      setSummary(currSum);
      setPrevSummary(prevSum);
      setExpenseBreakdown(expCats);
      setIncomeBreakdown(incCats);
      setTransactions(txs);
    } catch {
      setToast({
        visible: true,
        message: 'Failed to load report data.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [range.startDate, range.endDate, range.prevStartDate, range.prevEndDate]);

  useFocusEffect(
    useCallback(() => {
      loadReportData();
    }, [loadReportData]),
  );

  const barGroups = useMemo(
    () =>
      buildBarChartGroups(
        period,
        range.startDate,
        range.endDate,
        transactions,
        weekStart,
        language,
      ),
    [period, range.startDate, range.endDate, transactions, weekStart, language],
  );

  const handleChangePeriod = useCallback((nextPeriod: PeriodType) => {
    setPeriod(nextPeriod);
    setOffset(0);
  }, []);

  const handlePrev = useCallback(() => {
    setOffset((prev) => prev - 1);
  }, []);

  const handleNext = useCallback(() => {
    setOffset((prev) => prev + 1);
  }, []);

  const handleExportPdf = useCallback(async () => {
    setExporting(true);
    try {
      await generateAndSharePdf({
        periodLabel: range.label,
        summary,
        expenseBreakdown,
        incomeBreakdown,
        transactions,
        language,
      });
    } catch {
      setToast({
        visible: true,
        message: 'Could not generate PDF report.',
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  }, [range.label, summary, expenseBreakdown, incomeBreakdown, transactions, language]);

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
          <Text style={styles.screenTitle}>{i18n.t('reports')}</Text>
          <View style={styles.headerRight}>
            <PdfExportButton
              onPress={handleExportPdf}
              loading={exporting}
              disabled={loading}
            />
          </View>
        </View>

        {/* Period Tabs + Navigator */}
        <PeriodTabs
          period={period}
          onChangePeriod={handleChangePeriod}
          periodLabel={range.label}
          transactionCount={summary.transactionCount}
          onPrev={handlePrev}
          onNext={handleNext}
          language={language}
        />

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        ) : (
          <>
            <SummaryRow summary={summary} />

            <ReportBarChart groups={barGroups} />

            <CategoryPieChart
              expenseBreakdown={expenseBreakdown}
              incomeBreakdown={incomeBreakdown}
              language={language}
            />

            <InsightsCard
              currentSummary={summary}
              prevSummary={prevSummary}
              transactions={transactions}
              effectiveDays={range.effectiveDays}
              prevPeriodWord={range.prevPeriodWord}
              language={language}
            />
          </>
        )}
      </ScrollView>

      <Toast
        visible={toast.visible}
        message={toast.message}
        variant={toast.variant}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
      />
    </SafeAreaView>
  );
}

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
    gap: spacing.base,
    paddingBottom: spacing['4xl'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSide: {
    width: 44,
  },
  screenTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  headerRight: {
    width: 44,
    alignItems: 'flex-end',
  },
  loadingContainer: {
    paddingVertical: spacing['5xl'],
    alignItems: 'center',
  },
});
