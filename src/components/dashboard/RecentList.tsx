import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/constants/theme';
import { formatMoney, formatDate } from '@/utils/format';
import { getCategoryByKey } from '@/constants/categories';
import { useSettingsStore } from '@/store';
import { Card } from '@/components/ui';
import type { Transaction } from '@/types';

interface RecentListProps {
  transactions: Transaction[];
}

function TransactionRow({
  item,
  isLast,
}: {
  item: Transaction;
  isLast: boolean;
}) {
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);
  const cat = getCategoryByKey(item.category);
  const iconName = (cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap;
  const label =
    item.description ||
    (cat ? (language === 'bn' ? cat.bn : cat.en) : item.category);
  const signed =
    item.type === 'expense' ? -item.amount_paisa : item.amount_paisa;
  const amountColor = item.type === 'expense' ? colors.expense : colors.income;
  const formatted = formatMoney(signed, true);
  const takaIndex = formatted.indexOf('৳');

  return (
    <TouchableOpacity
      style={[styles.row, isLast && styles.rowLast]}
      activeOpacity={0.6}
      onPress={() =>
        router.push({
          pathname: '/(modals)/add-transaction',
          params: { id: String(item.id) },
        })
      }
    >
      <View style={styles.iconContainer}>
        <Feather name={iconName} size={18} color={colors.textMuted} />
      </View>
      <View style={styles.rowContent}>
        <Text style={styles.rowLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.rowDate}>{formatDate(item.date, language)}</Text>
      </View>
      <Text style={[styles.rowAmount, { color: amountColor }]} numberOfLines={1}>
        {takaIndex !== -1 ? (
          <>
            {formatted.slice(0, takaIndex)}
            <Text style={styles.takaGlyph}>৳</Text>
            {formatted.slice(takaIndex + 1)}
          </>
        ) : (
          formatted
        )}
      </Text>
    </TouchableOpacity>
  );
}

export default function RecentList({ transactions }: RecentListProps) {
  const items = transactions.slice(0, 5);

  return (
    <Card style={styles.container}>
      {items.map((item, idx) => (
        <TransactionRow
          key={item.id}
          item={item}
          isLast={idx === items.length - 1}
        />
      ))}
    </Card>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const styles = StyleSheet.create({
  container: {
    padding: 0,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowContent: {
    flex: 1,
    marginRight: spacing.sm,
  },
  rowLabel: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  rowDate: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
  },
  rowAmount: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  takaGlyph: {
    fontFamily: monoFont,
    fontWeight: typography.weights.medium,
  },
});
