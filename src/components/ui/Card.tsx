import React from 'react';
import { View, StyleSheet, type ViewProps } from 'react-native';
import { colors, radius, spacing, shadow } from '@/constants/theme';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  /** Disable shadow (e.g. for nested cards). */
  flat?: boolean;
}

export function Card({ children, flat, style, ...rest }: CardProps) {
  return (
    <View style={[styles.card, !flat && shadow.sm, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
});
