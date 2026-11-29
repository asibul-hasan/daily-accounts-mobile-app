import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { colors, radius, spacing, typography } from '@/constants/theme';
import i18n from '@/i18n';
import { useSettingsStore } from '@/store';

export type PinModalMode = 'setup' | 'verify_disable' | 'change';

interface PinSetupModalProps {
  visible: boolean;
  mode: PinModalMode;
  onClose: () => void;
  onSuccess: () => void;
}

type Step = 'verify_current' | 'enter_new' | 'confirm_new';

const PIN_LENGTH = 4;
const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'del'],
] as const;

export function PinSetupModal({
  visible,
  mode,
  onClose,
  onSuccess,
}: PinSetupModalProps) {
  const language = useSettingsStore((s) => s.language);
  const [step, setStep] = useState<Step>('enter_new');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setPin('');
      setFirstPin('');
      setError('');
      setBusy(false);
      setStep(mode === 'setup' ? 'enter_new' : 'verify_current');
    }
  }, [visible, mode]);

  const verifyCurrentPin = useCallback(async (entered: string): Promise<boolean> => {
    const storedHash = await SecureStore.getItemAsync('pin_hash');
    const storedSalt = await SecureStore.getItemAsync('pin_salt');
    if (!storedHash || !storedSalt) return false;
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      storedSalt + entered
    );
    return hash === storedHash;
  }, []);

  const saveNewPin = useCallback(async (newPin: string) => {
    const salt = Crypto.randomUUID();
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      salt + newPin
    );
    await SecureStore.setItemAsync('pin_salt', salt);
    await SecureStore.setItemAsync('pin_hash', hash);
  }, []);

  const handleCompletePin = useCallback(
    async (entered: string) => {
      if (busy) return;
      setBusy(true);
      try {
        if (step === 'verify_current') {
          const valid = await verifyCurrentPin(entered);
          if (!valid) {
            setError(i18n.t('wrongPIN'));
            setPin('');
            return;
          }
          if (mode === 'verify_disable') {
            await SecureStore.deleteItemAsync('pin_hash');
            await SecureStore.deleteItemAsync('pin_salt');
            onSuccess();
            return;
          }
          setPin('');
          setError('');
          setStep('enter_new');
          return;
        }

        if (step === 'enter_new') {
          setFirstPin(entered);
          setPin('');
          setError('');
          setStep('confirm_new');
          return;
        }

        if (step === 'confirm_new') {
          if (entered !== firstPin) {
            setError(
              language === 'bn'
                ? 'পিন মেলেনি। আবার চেষ্টা করুন।'
                : 'PINs do not match. Try again.'
            );
            setPin('');
            setFirstPin('');
            setStep('enter_new');
            return;
          }
          await saveNewPin(entered);
          onSuccess();
        }
      } catch {
        setError(
          language === 'bn'
            ? 'পিন সংরক্ষণ করা যায়নি।'
            : 'Could not process PIN.'
        );
        setPin('');
      } finally {
        setBusy(false);
      }
    },
    [busy, step, mode, firstPin, language, verifyCurrentPin, saveNewPin, onSuccess]
  );

  const handleDigit = (digit: string) => {
    if (busy || pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === PIN_LENGTH) {
      void handleCompletePin(next);
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const getTitle = () => {
    if (mode === 'verify_disable') {
      return language === 'bn' ? 'পিন লক বন্ধ করুন' : 'Turn off PIN lock';
    }
    if (mode === 'change') {
      return i18n.t('changePIN');
    }
    return i18n.t('appPinLock');
  };

  const getPrompt = () => {
    if (step === 'verify_current') {
      return language === 'bn' ? 'বর্তমান পিন দিন' : 'Enter current PIN';
    }
    if (step === 'confirm_new') {
      return i18n.t('confirmPIN');
    }
    return mode === 'change'
      ? language === 'bn'
        ? 'নতুন পিন দিন'
        : 'Enter new PIN'
      : i18n.t('enterPIN');
  };

  const showWarning = step === 'enter_new' || step === 'confirm_new';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            style={styles.closeButton}
            accessibilityLabel={i18n.t('cancel')}
          >
            <Feather name="x" size={20} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>{getTitle()}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.body}>
          <Text style={styles.prompt}>{getPrompt()}</Text>

          <View style={styles.dotsRow}>
            {Array.from({ length: PIN_LENGTH }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  index < pin.length && styles.dotFilled,
                  error ? styles.dotError : null,
                ]}
              />
            ))}
          </View>

          <View style={styles.feedbackBox}>
            {busy ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}
          </View>

          {showWarning ? (
            <View style={styles.warningCard}>
              <Feather
                name="alert-circle"
                size={18}
                color={colors.textMuted}
                style={styles.warningIcon}
              />
              <Text style={styles.warningText}>{i18n.t('pinWarning')}</Text>
            </View>
          ) : null}

          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.keypadRow}>
                {row.map((key, colIndex) => {
                  if (key === '') {
                    return <View key={colIndex} style={styles.keyEmpty} />;
                  }
                  if (key === 'del') {
                    return (
                      <Pressable
                        key={colIndex}
                        onPress={handleBackspace}
                        disabled={busy || pin.length === 0}
                        style={({ pressed }) => [
                          styles.keyButton,
                          pressed && styles.keyPressed,
                        ]}
                        accessibilityLabel="Backspace"
                      >
                        <Feather
                          name="delete"
                          size={20}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                    );
                  }
                  return (
                    <Pressable
                      key={colIndex}
                      onPress={() => handleDigit(key)}
                      disabled={busy}
                      style={({ pressed }) => [
                        styles.keyButton,
                        pressed && styles.keyPressed,
                      ]}
                    >
                      <Text style={styles.keyLabel}>{key}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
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
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
    backgroundColor: colors.card,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 40,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  prompt: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    marginBottom: spacing.xl,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: spacing.base,
    marginBottom: spacing.base,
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
  feedbackBox: {
    minHeight: 24,
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.expense,
    textAlign: 'center',
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.raised,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
    maxWidth: 320,
  },
  warningIcon: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  warningText: {
    flex: 1,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    lineHeight: typography.sizes.xs * typography.lineHeights.normal,
  },
  keypad: {
    width: 264,
    gap: spacing.md,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keyButton: {
    width: 72,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: colors.raised,
  },
  keyEmpty: {
    width: 72,
    height: 56,
  },
  keyLabel: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
