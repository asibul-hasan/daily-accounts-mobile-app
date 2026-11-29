import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, typography, shadow } from '@/constants/theme';

interface PinPadProps {
  onPress: (digit: string) => void;
  onDelete: () => void;
  onBiometric?: () => void;
  showBiometric?: boolean;
  disabled?: boolean;
}

const keys = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['biometric', '0', 'delete'],
];

export default function PinPad({
  onPress,
  onDelete,
  onBiometric,
  showBiometric = false,
  disabled = false,
}: PinPadProps) {
  return (
    <View style={styles.container}>
      {keys.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((key) => {
            if (key === 'delete') {
              return (
                <TouchableOpacity
                  key={key}
                  style={styles.actionKey}
                  onPress={onDelete}
                  disabled={disabled}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityLabel="Delete"
                >
                  <Feather
                    name="delete"
                    size={22}
                    color={disabled ? colors.textMuted : colors.textPrimary}
                  />
                </TouchableOpacity>
              );
            }
            if (key === 'biometric') {
              if (!showBiometric) {
                return <View key={key} style={styles.spacerKey} />;
              }
              return (
                <TouchableOpacity
                  key={key}
                  style={styles.actionKey}
                  onPress={onBiometric}
                  disabled={disabled}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityLabel="Fingerprint unlock"
                >
                  <Feather
                    name="shield"
                    size={22}
                    color={disabled ? colors.textMuted : colors.accent}
                  />
                </TouchableOpacity>
              );
            }
            return (
              <TouchableOpacity
                key={key}
                style={styles.key}
                onPress={() => onPress(key)}
                disabled={disabled}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel={key}
              >
                <Text
                  style={[
                    styles.keyText,
                    disabled && styles.keyTextDisabled,
                  ]}
                >
                  {key}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const KEY_SIZE = 72;

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  actionKey: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacerKey: {
    width: KEY_SIZE,
    height: KEY_SIZE,
  },
  keyText: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  keyTextDisabled: {
    color: colors.textMuted,
  },
});
