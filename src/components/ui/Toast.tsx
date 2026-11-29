import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography, shadow, motion } from '@/constants/theme';

type ToastVariant = 'success' | 'error';

interface ToastProps {
  message: string;
  variant?: ToastVariant;
  visible: boolean;
  /** Auto-dismiss duration in ms. Default 2500. */
  duration?: number;
  onDismiss: () => void;
  style?: ViewStyle;
}

const iconMap: Record<ToastVariant, React.ComponentProps<typeof Feather>['name']> = {
  success: 'check-circle',
  error: 'alert-circle',
};

const colorMap: Record<ToastVariant, string> = {
  success: colors.income,
  error: colors.expense,
};

export function Toast({
  message,
  variant = 'success',
  visible,
  duration = 2500,
  onDismiss,
  style,
}: ToastProps) {
  const translateY = useRef(new Animated.Value(80)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!visible) return;

    translateY.setValue(80);
    opacity.setValue(0);

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: motion.normal,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.normal,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 80,
          duration: motion.fast,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: motion.fast,
          useNativeDriver: true,
        }),
      ]).start(() => onDismissRef.current());
    }, duration);

    return () => clearTimeout(timer);
  }, [visible, duration, translateY, opacity]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        shadow.md,
        { transform: [{ translateY }], opacity },
        style,
      ]}
    >
      <Feather
        name={iconMap[variant]}
        size={18}
        color={colorMap[variant]}
        style={styles.icon}
      />
      <Text style={styles.message} numberOfLines={2}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: spacing['3xl'],
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  icon: {
    marginRight: spacing.sm,
  },
  message: {
    flex: 1,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
});
