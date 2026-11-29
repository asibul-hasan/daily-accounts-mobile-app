import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, typography } from '@/constants/theme';

export interface SettingRowProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle?: string;
  value?: string;
  rightElement?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  isLast?: boolean;
}

export function SettingRow({
  icon,
  title,
  subtitle,
  value,
  rightElement,
  showChevron = false,
  onPress,
  disabled = false,
  destructive = false,
  isLast = false,
}: SettingRowProps) {
  const iconColor = destructive ? colors.expense : colors.textMuted;

  const content = (
    <View
      style={[
        styles.row,
        !isLast && styles.rowBorder,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.iconBox}>
        <Feather name={icon} size={18} color={iconColor} />
      </View>

      <View style={styles.textColumn}>
        <Text
          style={[styles.title, destructive && styles.destructiveTitle]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.rightColumn}>
        {value ? (
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {rightElement}
        {showChevron ? (
          <Feather
            name="chevron-right"
            size={18}
            color={colors.textMuted}
            style={styles.chevron}
          />
        ) : null}
      </View>
    </View>
  );

  if (onPress && !disabled) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  pressed: {
    backgroundColor: colors.raised,
  },
  disabled: {
    opacity: 0.45,
  },
  iconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  textColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  destructiveTitle: {
    color: colors.expense,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: 2,
  },
  rightColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.sm,
  },
  value: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  chevron: {
    marginLeft: spacing.xs,
  },
});
