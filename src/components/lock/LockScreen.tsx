import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { colors, spacing, typography } from '@/constants/theme';
import { useLockStore, useSettingsStore } from '@/store';
import i18n from '@/i18n';
import PinPad from './PinPad';

const PIN_LENGTH = 4;

export default function LockScreen() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const { lockedUntil, unlock, addFailedAttempt, resetAttempts } =
    useLockStore();
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);
  useSettingsStore((s) => s.language);
  const [showBiometric, setShowBiometric] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const biometricAutoTriggered = useRef(false);

  // Check biometric hardware availability
  useEffect(() => {
    let mounted = true;
    if (biometricEnabled) {
      Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ])
        .then(([has, enrolled]) => {
          if (mounted) setShowBiometric(has && enrolled);
        })
        .catch(() => {
          if (mounted) setShowBiometric(false);
        });
    } else {
      setShowBiometric(false);
    }
    return () => {
      mounted = false;
    };
  }, [biometricEnabled]);

  // Countdown timer for 30s lockout after 5 wrong attempts
  useEffect(() => {
    if (!lockedUntil) {
      setCooldownSeconds(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownSeconds(0);
        setError('');
        resetAttempts();
      } else {
        setCooldownSeconds(remaining);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [lockedUntil, resetAttempts]);

  const shake = useCallback(() => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  const verifyPin = useCallback(
    async (enteredPin: string) => {
      try {
        const [storedHash, storedSalt] = await Promise.all([
          SecureStore.getItemAsync('pin_hash'),
          SecureStore.getItemAsync('pin_salt'),
        ]);
        if (!storedHash || !storedSalt) {
          setPin('');
          setError(i18n.t('wrongPIN'));
          return;
        }

        const hash = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          storedSalt + enteredPin,
        );

        if (hash === storedHash) {
          unlock();
          setPin('');
          setError('');
        } else {
          addFailedAttempt();
          shake();
          setPin('');
          setError(i18n.t('wrongPIN'));
        }
      } catch {
        setPin('');
        setError(i18n.t('wrongPIN'));
      }
    },
    [unlock, addFailedAttempt, shake],
  );

  const handlePress = useCallback(
    (digit: string) => {
      if (cooldownSeconds > 0 || pin.length >= PIN_LENGTH) return;
      const next = pin + digit;
      setPin(next);
      setError('');
      if (next.length === PIN_LENGTH) {
        verifyPin(next);
      }
    },
    [pin, cooldownSeconds, verifyPin],
  );

  const handleDelete = useCallback(() => {
    if (cooldownSeconds > 0) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  }, [cooldownSeconds]);

  const handleBiometric = useCallback(async () => {
    if (cooldownSeconds > 0) return;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: i18n.t('enterPIN'),
        fallbackLabel: '',
        disableDeviceFallback: true,
      });
      if (result.success) {
        unlock();
        setPin('');
        setError('');
      }
    } catch {
      // User cancelled or authentication failed
    }
  }, [cooldownSeconds, unlock]);

  // Auto-trigger biometric prompt once when available
  useEffect(() => {
    if (showBiometric && !lockedUntil && !biometricAutoTriggered.current) {
      biometricAutoTriggered.current = true;
      handleBiometric();
    }
  }, [showBiometric, lockedUntil, handleBiometric]);

  const isLockedOut = cooldownSeconds > 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{i18n.t('appName')}</Text>
        <Text style={styles.subtitle}>{i18n.t('enterPIN')}</Text>
      </View>

      <Animated.View
        style={[styles.dots, { transform: [{ translateX: shakeAnim }] }]}
      >
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i < pin.length && styles.dotFilled,
              (error || isLockedOut) && styles.dotError,
            ]}
          />
        ))}
      </Animated.View>

      {isLockedOut ? (
        <Text style={styles.errorText}>
          {i18n.t('lockedOut')} ({cooldownSeconds}s)
        </Text>
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <View style={styles.errorPlaceholder} />
      )}

      <PinPad
        onPress={handlePress}
        onDelete={handleDelete}
        onBiometric={handleBiometric}
        showBiometric={showBiometric}
        disabled={isLockedOut}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing['3xl'],
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.base,
    marginBottom: spacing.lg,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dotError: {
    borderColor: colors.expense,
    backgroundColor: colors.expense,
  },
  errorText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.expense,
    marginBottom: spacing.lg,
    textAlign: 'center',
    minHeight: 20,
  },
  errorPlaceholder: {
    minHeight: 20,
    marginBottom: spacing.lg,
  },
});
