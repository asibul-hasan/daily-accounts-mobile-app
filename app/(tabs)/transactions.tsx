import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Animated,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography, shadow, motion } from '@/constants/theme';
import { getCategoriesForType } from '@/constants/categories';
import {
  getTransactionsByMonth,
  getAllTransactions,
  searchTransactions,
  deleteTransaction,
} from '@/db';
import { useSettingsStore, useDashboardStore } from '@/store';
import { IconButton, SearchBar, EmptyState } from '@/components/ui';
import {
  TransactionList,
  FilterBar,
  type TypeFilter,
  type MonthFilter,
} from '@/components/transactions';
import i18n from '@/i18n';
import type { Transaction } from '@/types';

const PAGE_SIZE = 50;
const UNDO_TIMEOUT_MS = 5000;

function getMonthBounds(year: number, month: number): { startDate: string; endDate: string } {
  const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const endMonth = month === 11 ? 0 : month + 1;
  const endYear = month === 11 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth + 1).padStart(2, '0')}-01`;
  return { startDate, endDate };
}

export default function TransactionsScreen() {
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);
  const reloadDashboard = useDashboardStore((s) => s.reload);

  const now = new Date();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [monthFilter, setMonthFilter] = useState<MonthFilter>({
    allTime: false,
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const offsetRef = useRef(0);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);

  // Soft-delete undo state
  const [pendingDelete, setPendingDelete] = useState<{
    tx: Transaction;
    index: number;
  } | null>(null);
  const pendingDeleteRef = useRef<{ tx: Transaction; index: number } | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoAnim = useRef(new Animated.Value(0)).current;

  const commitPendingDelete = useCallback(
    async (target?: { tx: Transaction; index: number } | null) => {
      const item = target ?? pendingDeleteRef.current;
      if (!item) return;

      if (deleteTimerRef.current) {
        clearTimeout(deleteTimerRef.current);
        deleteTimerRef.current = null;
      }
      pendingDeleteRef.current = null;
      setPendingDelete(null);

      try {
        await deleteTransaction(item.tx.id);
        await reloadDashboard();
      } catch {
        // Ignore if already deleted
      }
    },
    [reloadDashboard]
  );

  // Flush any pending soft delete when leaving the screen
  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) {
        clearTimeout(deleteTimerRef.current);
      }
      const remaining = pendingDeleteRef.current;
      if (remaining) {
        pendingDeleteRef.current = null;
        deleteTransaction(remaining.tx.id)
          .then(() => reloadDashboard())
          .catch(() => {});
      }
    };
  }, [reloadDashboard]);

  useEffect(() => {
    if (pendingDelete) {
      Animated.timing(undoAnim, {
        toValue: 1,
        duration: motion.normal,
        useNativeDriver: true,
      }).start();
    } else {
      undoAnim.setValue(0);
    }
  }, [pendingDelete, undoAnim]);

  const fetchTransactions = useCallback(
    async (reset: boolean) => {
      if (!reset && (loadingRef.current || !hasMore)) return;

      const reqId = ++requestIdRef.current;
      loadingRef.current = true;
      if (!reset) setLoadingMore(true);

      try {
        const dbType = typeFilter === 'all' ? undefined : typeFilter;
        const trimmedSearch = searchQuery.trim();
        const hiddenId = pendingDeleteRef.current?.tx.id;

        if (trimmedSearch.length > 0) {
          const bounds = monthFilter.allTime
            ? undefined
            : getMonthBounds(monthFilter.year, monthFilter.month);
          const rows = await searchTransactions(
            trimmedSearch,
            bounds?.startDate,
            bounds?.endDate
          );
          if (reqId !== requestIdRef.current) return;

          const filtered = rows.filter((tx) => {
            if (hiddenId !== undefined && tx.id === hiddenId) return false;
            if (dbType && tx.type !== dbType) return false;
            if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
            return true;
          });

          setTransactions(filtered);
          setHasMore(false);
          offsetRef.current = filtered.length;
          return;
        }

        let currentOffset = reset ? 0 : offsetRef.current;
        const collected: Transaction[] = [];
        let reachedEnd = false;
        let batches = 0;

        // Fetch up to 4 batches if a category filter yields sparse matches
        do {
          const rawRows = monthFilter.allTime
            ? await getAllTransactions(dbType, currentOffset, PAGE_SIZE)
            : await getTransactionsByMonth(
                monthFilter.year,
                monthFilter.month,
                dbType,
                currentOffset,
                PAGE_SIZE
              );
          if (reqId !== requestIdRef.current) return;

          currentOffset += rawRows.length;
          if (rawRows.length < PAGE_SIZE) {
            reachedEnd = true;
          }

          for (const tx of rawRows) {
            if (hiddenId !== undefined && tx.id === hiddenId) continue;
            if (categoryFilter !== 'all' && tx.category !== categoryFilter) continue;
            collected.push(tx);
          }
          batches++;
        } while (!reachedEnd && categoryFilter !== 'all' && collected.length < 20 && batches < 4);

        offsetRef.current = currentOffset;
        setHasMore(!reachedEnd);

        if (reset) {
          setTransactions(collected);
        } else {
          setTransactions((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            const merged = [...prev];
            for (const item of collected) {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            }
            return merged;
          });
        }
      } finally {
        if (reqId === requestIdRef.current) {
          loadingRef.current = false;
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [typeFilter, monthFilter, categoryFilter, searchQuery, hasMore]
  );

  // Reload whenever filters change
  useEffect(() => {
    offsetRef.current = 0;
    setHasMore(true);
    fetchTransactions(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, monthFilter, categoryFilter, searchQuery]);

  // Reload when tab gains focus
  useFocusEffect(
    useCallback(() => {
      offsetRef.current = 0;
      setHasMore(true);
      fetchTransactions(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [typeFilter, monthFilter, categoryFilter, searchQuery])
  );

  const handleChangeType = (nextType: TypeFilter) => {
    setTypeFilter(nextType);
    if (nextType !== 'all' && categoryFilter !== 'all') {
      const valid = getCategoriesForType(nextType).some(
        (c) => c.key === categoryFilter
      );
      if (!valid) {
        setCategoryFilter('all');
      }
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    offsetRef.current = 0;
    setHasMore(true);
    fetchTransactions(true);
  };

  const handlePressRow = (tx: Transaction) => {
    router.push({
      pathname: '/(modals)/add-transaction',
      params: { id: String(tx.id) },
    });
  };

  const handleSwipeDelete = async (tx: Transaction) => {
    // Commit any previous soft-deleted item immediately
    if (pendingDeleteRef.current) {
      await commitPendingDelete(pendingDeleteRef.current);
    }

    const foundIndex = transactions.findIndex((item) => item.id === tx.id);
    const removedIndex = foundIndex >= 0 ? foundIndex : 0;
    setTransactions((prev) => prev.filter((item) => item.id !== tx.id));

    const entry = { tx, index: removedIndex };
    pendingDeleteRef.current = entry;
    setPendingDelete(entry);

    deleteTimerRef.current = setTimeout(() => {
      commitPendingDelete(entry);
    }, UNDO_TIMEOUT_MS);
  };

  const handleUndoDelete = () => {
    const entry = pendingDeleteRef.current;
    if (!entry) return;

    if (deleteTimerRef.current) {
      clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
    pendingDeleteRef.current = null;
    setPendingDelete(null);

    setTransactions((prev) => {
      if (prev.some((item) => item.id === entry.tx.id)) return prev;
      const next = [...prev];
      const idx = Math.min(entry.index, next.length);
      next.splice(idx, 0, entry.tx);
      return next;
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{i18n.t('transactions')}</Text>
        <IconButton
          icon="plus"
          size={20}
          color={colors.textPrimary}
          onPress={() => router.push('/(modals)/add-transaction')}
          accessibilityLabel={i18n.t('addTransaction')}
        />
      </View>

      {/* Search & Filters */}
      <View style={styles.searchWrap}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={i18n.t('search')}
        />
      </View>

      <FilterBar
        typeFilter={typeFilter}
        onChangeType={handleChangeType}
        monthFilter={monthFilter}
        onChangeMonth={setMonthFilter}
        categoryFilter={categoryFilter}
        onChangeCategory={setCategoryFilter}
        language={language}
      />

      {/* Transaction SectionList */}
      <View style={styles.listWrap}>
        <TransactionList
          transactions={transactions}
          language={language}
          onPressRow={handlePressRow}
          onDeleteRow={handleSwipeDelete}
          onEndReached={() => {
            if (hasMore && !loadingRef.current) {
              fetchTransactions(false);
            }
          }}
          loadingMore={loadingMore}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="list"
              title={i18n.t('noTransactions')}
            />
          }
        />
      </View>

      {/* Undo Toast */}
      {pendingDelete && (
        <Animated.View
          style={[
            styles.undoToast,
            shadow.md,
            {
              opacity: undoAnim,
              transform: [
                {
                  translateY: undoAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [24, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Feather
            name="trash-2"
            size={16}
            color={colors.expense}
            style={styles.undoIcon}
          />
          <Text style={styles.undoMessage} numberOfLines={1}>
            {pendingDelete.tx.description.trim() || i18n.t('delete')}
          </Text>
          <Pressable onPress={handleUndoDelete} style={styles.undoBtn}>
            <Text style={styles.undoBtnText}>
              {language === 'bn' ? 'পূর্বাবস্থায়' : 'Undo'}
            </Text>
          </Pressable>
        </Animated.View>
      )}

      {/* FAB bottom-right */}
      <Pressable
        onPress={() => router.push('/(modals)/add-transaction')}
        style={({ pressed }) => [
          styles.fab,
          shadow.md,
          pressed && styles.fabPressed,
        ]}
        accessibilityLabel={i18n.t('addTransaction')}
        accessibilityRole="button"
      >
        <Feather name="plus" size={24} color={colors.white} />
      </Pressable>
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
    paddingLeft: spacing.base,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  searchWrap: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
  },
  listWrap: {
    flex: 1,
  },
  undoToast: {
    position: 'absolute',
    bottom: 96,
    left: spacing.base,
    right: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  undoIcon: {
    marginRight: spacing.sm,
  },
  undoMessage: {
    flex: 1,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  undoBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginLeft: spacing.sm,
  },
  undoBtnText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.accent,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: {
    opacity: 0.9,
  },
});
