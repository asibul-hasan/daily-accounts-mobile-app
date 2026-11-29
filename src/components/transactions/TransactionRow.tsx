import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Animated,
  PanResponder,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, typography, motion } from '@/constants/theme';
import { getCategoryByKey } from '@/constants/categories';
import { formatDate } from '@/utils/format';
import { AmountDisplay } from '@/components/ui';
import type { Transaction } from '@/types';

interface TransactionRowProps {
  transaction: Transaction;
  language?: 'en' | 'bn';
  onPress: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
}

const DELETE_REVEAL_WIDTH = 76;
const FULL_SWIPE_THRESHOLD = 148;

export function TransactionRow({
  transaction,
  language = 'en',
  onPress,
  onDelete,
}: TransactionRowProps) {
  const category = getCategoryByKey(transaction.category);
  const categoryLabel = category
    ? language === 'bn'
      ? category.bn
      : category.en
    : transaction.category;
  const iconName = (category?.icon ?? 'more-horizontal') as React.ComponentProps<
    typeof Feather
  >['name'];

  const title = transaction.description.trim() || categoryLabel;
  const subtitle = `${categoryLabel} · ${formatDate(transaction.date, language)}`;
  const signedPaisa =
    transaction.type === 'expense'
      ? -Math.abs(transaction.amount_paisa)
      : Math.abs(transaction.amount_paisa);

  const translateX = useRef(new Animated.Value(0)).current;
  const currentOffset = useRef(0);
  const isOpen = useRef(false);
  const latestTxRef = useRef(transaction);
  const latestOnDeleteRef = useRef(onDelete);
  latestTxRef.current = transaction;
  latestOnDeleteRef.current = onDelete;

  useEffect(() => {
    const id = translateX.addListener(({ value }) => {
      currentOffset.current = value;
    });
    return () => translateX.removeListener(id);
  }, [translateX]);

  const animateTo = (toValue: number, callback?: () => void) => {
    isOpen.current = toValue < 0;
    Animated.timing(translateX, {
      toValue,
      duration: motion.fast,
      useNativeDriver: true,
    }).start(callback);
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        if (!latestOnDeleteRef.current) return false;
        const horizontal =
          Math.abs(gestureState.dx) > 10 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5;
        if (!horizontal) return false;
        // Allow swipe left when closed, or swipe right/left when open
        return isOpen.current || gestureState.dx < -8;
      },
      onPanResponderMove: (_, gestureState) => {
        const base = isOpen.current ? -DELETE_REVEAL_WIDTH : 0;
        const next = Math.min(0, Math.max(-FULL_SWIPE_THRESHOLD - 24, base + gestureState.dx));
        translateX.setValue(next);
      },
      onPanResponderRelease: (_, gestureState) => {
        const base = isOpen.current ? -DELETE_REVEAL_WIDTH : 0;
        const endX = base + gestureState.dx;
        if (endX <= -FULL_SWIPE_THRESHOLD && latestOnDeleteRef.current) {
          animateTo(-320, () => latestOnDeleteRef.current?.(latestTxRef.current));
        } else if (endX <= -DELETE_REVEAL_WIDTH / 2) {
          animateTo(-DELETE_REVEAL_WIDTH);
        } else {
          animateTo(0);
        }
      },
      onPanResponderTerminate: () => {
        animateTo(isOpen.current ? -DELETE_REVEAL_WIDTH : 0);
      },
    })
  ).current;

  const handleRowPress = () => {
    if (isOpen.current) {
      animateTo(0);
      return;
    }
    onPress(transaction);
  };

  const handleDeletePress = () => {
    if (!onDelete) return;
    animateTo(0, () => onDelete(transaction));
  };

  return (
    <View style={styles.wrapper}>
      {onDelete && (
        <View style={styles.deleteBackdrop}>
          <Pressable
            onPress={handleDeletePress}
            style={styles.deleteBtn}
            accessibilityLabel="Delete transaction"
            accessibilityRole="button"
          >
            <Feather name="trash-2" size={18} color={colors.white} />
          </Pressable>
        </View>
      )}

      <Animated.View
        style={[styles.animatedRow, { transform: [{ translateX }] }]}
        {...(onDelete ? panResponder.panHandlers : {})}
      >
        <Pressable
          onPress={handleRowPress}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.iconBox}>
            <Feather name={iconName} size={18} color={colors.textMuted} />
          </View>

          <View style={styles.content}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>

          <View style={styles.amountWrap}>
            <AmountDisplay
              paisa={signedPaisa}
              type={transaction.type}
              showSign
              size="base"
            />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  deleteBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.expense,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: DELETE_REVEAL_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedRow: {
    backgroundColor: colors.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    backgroundColor: colors.card,
  },
  rowPressed: {
    backgroundColor: colors.raised,
  },
  iconBox: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  content: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: 2,
  },
  amountWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
