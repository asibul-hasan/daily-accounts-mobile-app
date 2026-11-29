import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { searchTransactions } from '@/db';
import { useSettingsStore } from '@/store';
import { formatDate, todayStr } from '@/utils/format';
import { IconButton, SearchBar, EmptyState } from '@/components/ui';
import { TransactionRow, DatePickerModal } from '@/components/transactions';
import i18n from '@/i18n';
import type { Transaction } from '@/types';

type DateRangePreset = 'all' | 'month' | 'last30' | 'custom';

function addDays(dateStr: string, days: number): string {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getPresetBounds(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string
): { startDate?: string; endDate?: string } {
  const now = new Date();
  if (preset === 'all') {
    return {};
  }
  if (preset === 'month') {
    const year = now.getFullYear();
    const month = now.getMonth();
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endMonth = month === 11 ? 0 : month + 1;
    const endYear = month === 11 ? year + 1 : year;
    const endDate = `${endYear}-${String(endMonth + 1).padStart(2, '0')}-01`;
    return { startDate, endDate };
  }
  if (preset === 'last30') {
    const today = todayStr();
    return {
      startDate: addDays(today, -29),
      endDate: addDays(today, 1),
    };
  }
  // Custom: endDate is exclusive in searchTransactions, so add 1 day
  const start = customStart <= customEnd ? customStart : customEnd;
  const end = customStart <= customEnd ? customEnd : customStart;
  return {
    startDate: start,
    endDate: addDays(end, 1),
  };
}

export default function SearchScreen() {
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);

  const today = todayStr();
  const [query, setQuery] = useState('');
  const [preset, setPreset] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState(addDays(today, -30));
  const [customEnd, setCustomEnd] = useState(today);
  const [pickingBound, setPickingBound] = useState<'start' | 'end' | null>(null);

  const [results, setResults] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed && preset === 'all') {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { startDate, endDate } = getPresetBounds(
        preset,
        customStart,
        customEnd
      );
      const rows = await searchTransactions(trimmed, startDate, endDate);
      setResults(rows);
    } finally {
      setLoading(false);
    }
  }, [query, preset, customStart, customEnd]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [runSearch]);

  useFocusEffect(
    useCallback(() => {
      runSearch();
    }, [runSearch])
  );

  const presets: Array<{ key: DateRangePreset; label: string }> = [
    { key: 'all', label: i18n.t('allTime') },
    { key: 'month', label: i18n.t('month') },
    { key: 'last30', label: language === 'bn' ? '৩০ দিন' : '30d' },
    { key: 'custom', label: language === 'bn' ? 'কাস্টম' : 'Custom' },
  ];

  const hasCriteria = query.trim().length > 0 || preset !== 'all';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={20}
          color={colors.textPrimary}
          onPress={() => router.back()}
          accessibilityLabel={i18n.t('cancel')}
        />
        <Text style={styles.title}>{i18n.t('search')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={`${i18n.t('description')}, ${i18n.t('category')}, ${i18n.t('notes')}`}
        />
      </View>

      {/* Date Range Filter */}
      <View style={styles.filterSection}>
        <View style={styles.presetRow}>
          {presets.map((item) => {
            const active = preset === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setPreset(item.key)}
                style={[
                  styles.presetChip,
                  active ? styles.presetChipActive : styles.presetChipInactive,
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    active ? styles.presetTextActive : styles.presetTextInactive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {preset === 'custom' && (
          <View style={styles.customRangeRow}>
            <Pressable
              onPress={() => setPickingBound('start')}
              style={styles.dateBox}
            >
              <Feather name="calendar" size={15} color={colors.textMuted} />
              <Text style={styles.dateBoxText}>
                {formatDate(customStart, language)}
              </Text>
            </Pressable>
            <Feather name="arrow-right" size={15} color={colors.textMuted} />
            <Pressable
              onPress={() => setPickingBound('end')}
              style={styles.dateBox}
            >
              <Feather name="calendar" size={15} color={colors.textMuted} />
              <Text style={styles.dateBoxText}>
                {formatDate(customEnd, language)}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Results */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <TransactionRow
              transaction={item}
              language={language}
              onPress={(tx) =>
                router.push({
                  pathname: '/(modals)/add-transaction',
                  params: { id: String(tx.id) },
                })
              }
            />
          )}
          contentContainerStyle={
            results.length === 0 ? styles.emptyContainer : styles.listContent
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            hasCriteria ? (
              <EmptyState
                icon="inbox"
                title={i18n.t('noTransactions')}
              />
            ) : (
              <EmptyState
                icon="search"
                title={i18n.t('search')}
                message={`${i18n.t('description')}, ${i18n.t('category')}, ${i18n.t('notes')}`}
              />
            )
          }
        />
      )}

      <DatePickerModal
        visible={pickingBound !== null}
        value={pickingBound === 'start' ? customStart : customEnd}
        language={language}
        onSelect={(dateStr) => {
          if (pickingBound === 'start') {
            setCustomStart(dateStr);
          } else if (pickingBound === 'end') {
            setCustomEnd(dateStr);
          }
        }}
        onClose={() => setPickingBound(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 44,
  },
  searchWrap: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
  },
  filterSection: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  presetChip: {
    flex: 1,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: colors.accent,
  },
  presetChipInactive: {
    backgroundColor: colors.raised,
  },
  presetText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  presetTextActive: {
    color: colors.white,
  },
  presetTextInactive: {
    color: colors.textSecondary,
  },
  customRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    gap: spacing.sm,
  },
  dateBoxText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: spacing['2xl'],
  },
  emptyContainer: {
    flexGrow: 1,
  },
});
