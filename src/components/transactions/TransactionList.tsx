import React, { useMemo } from 'react';
import {
  SectionList,
  View,
  ActivityIndicator,
  StyleSheet,
  type RefreshControlProps,
} from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { formatDate } from '@/utils/format';
import { SectionHeader } from '@/components/ui';
import { TransactionRow } from './TransactionRow';
import type { Transaction } from '@/types';

export interface TransactionSection {
  date: string;
  dateLabel: string;
  netPaisa: number;
  data: Transaction[];
}

interface TransactionListProps {
  transactions: Transaction[];
  language?: 'en' | 'bn';
  onPressRow: (transaction: Transaction) => void;
  onDeleteRow?: (transaction: Transaction) => void;
  onEndReached?: () => void;
  loadingMore?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  ListHeaderComponent?: React.ComponentType | React.ReactElement | null;
  ListEmptyComponent?: React.ComponentType | React.ReactElement | null;
}

const MONTHS_UPPER_EN = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

function formatSectionDate(dateStr: string, language: 'en' | 'bn'): string {
  if (language === 'bn') {
    return formatDate(dateStr, 'bn');
  }
  const date = new Date(dateStr + 'T00:00:00');
  if (isNaN(date.getTime())) return dateStr;
  return `${MONTHS_UPPER_EN[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function TransactionList({
  transactions,
  language = 'en',
  onPressRow,
  onDeleteRow,
  onEndReached,
  loadingMore = false,
  refreshControl,
  ListHeaderComponent,
  ListEmptyComponent,
}: TransactionListProps) {
  const sections = useMemo<TransactionSection[]>(() => {
    const groups = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const existing = groups.get(tx.date);
      if (existing) {
        existing.push(tx);
      } else {
        groups.set(tx.date, [tx]);
      }
    }

    const result: TransactionSection[] = [];
    for (const [date, items] of groups.entries()) {
      const netPaisa = items.reduce((sum, item) => {
        return sum + (item.type === 'income' ? item.amount_paisa : -item.amount_paisa);
      }, 0);
      result.push({
        date,
        dateLabel: formatSectionDate(date, language),
        netPaisa,
        data: items,
      });
    }
    return result;
  }, [transactions, language]);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <TransactionRow
          transaction={item}
          language={language}
          onPress={onPressRow}
          onDelete={onDeleteRow}
        />
      )}
      renderSectionHeader={({ section }) => (
        <SectionHeader
          dateLabel={section.dateLabel}
          netPaisa={section.netPaisa}
        />
      )}
      stickySectionHeadersEnabled={false}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      refreshControl={refreshControl}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footerLoader}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        ) : (
          <View style={styles.footerSpacer} />
        )
      }
      contentContainerStyle={
        sections.length === 0 ? styles.emptyContainer : styles.listContent
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 96,
  },
  emptyContainer: {
    flexGrow: 1,
    paddingBottom: 96,
  },
  footerLoader: {
    paddingVertical: spacing.base,
    alignItems: 'center',
  },
  footerSpacer: {
    height: spacing.lg,
  },
});
