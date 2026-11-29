import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Category } from '@/constants/categories';

interface CategoryChipProps {
  category: Category;
  active: boolean;
  onPress: () => void;
  language?: 'en' | 'bn';
}

export function CategoryChip({
  category,
  active,
  onPress,
  language = 'en',
}: CategoryChipProps) {
  const label = language === 'bn' ? category.bn : category.en;
  const sublabel = language === 'bn' ? category.en : category.bn;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active ? styles.chipActive : styles.chipInactive,
        pressed && styles.pressed,
      ]}
    >
      <Feather
        name={category.icon as React.ComponentProps<typeof Feather>['name']}
        size={18}
        color={active ? colors.white : colors.textMuted}
      />
      <View style={styles.labels}>
        <Text
          style={[styles.label, active ? styles.labelActive : styles.labelInactive]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={[styles.sublabel, active ? styles.sublabelActive : styles.sublabelInactive]}
          numberOfLines={1}
        >
          {sublabel}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    gap: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.accent,
  },
  chipInactive: {
    backgroundColor: colors.raised,
  },
  pressed: {
    opacity: 0.85,
  },
  labels: {
    flexShrink: 1,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
  labelActive: {
    color: colors.white,
  },
  labelInactive: {
    color: colors.textPrimary,
  },
  sublabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
  },
  sublabelActive: {
    color: 'rgba(255,255,255,0.75)',
  },
  sublabelInactive: {
    color: colors.textMuted,
  },
});
