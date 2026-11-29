import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { colors, radius, spacing, typography, shadow } from '@/constants/theme';
import { Button } from '@/components/ui';
import { clearAllTransactions } from '@/db';
import { useSettingsStore, useDashboardStore, useLockStore } from '@/store';
import i18n, { setLanguage } from '@/i18n';
import { exportBackupJson } from './ExportRestoreSection';

interface ClearDataModalProps {
  visible: boolean;
  onClose: () => void;
  onCleared: () => void;
  onFeedback: (message: string, variant: 'success' | 'error') => void;
}

export function ClearDataModal({
  visible,
  onClose,
  onCleared,
  onFeedback,
}: ClearDataModalProps) {
  const pinEnabled = useSettingsStore((s) => s.pinEnabled);
  const language = useSettingsStore((s) => s.language);

  const [step, setStep] = useState<1 | 2>(1);
  const [confirmText, setConfirmText] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep(1);
      setConfirmText('');
      setPinInput('');
      setError('');
      setBusy(false);
    }
  }, [visible]);

  const handleExportFirst = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportBackupJson();
      onFeedback(
        language === 'bn' ? 'JSON ব্যাকআপ সম্পন্ন হয়েছে' : 'JSON backup exported',
        'success'
      );
    } catch {
      onFeedback(
        language === 'bn' ? 'রপ্তানি ব্যর্থ হয়েছে' : 'Export failed',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmClear = async () => {
    if (busy) return;
    setError('');

    if (pinEnabled) {
      if (pinInput.length !== 4) {
        setError(i18n.t('enterPIN'));
        return;
      }
      const storedHash = await SecureStore.getItemAsync('pin_hash');
      const storedSalt = await SecureStore.getItemAsync('pin_salt');
      if (storedHash && storedSalt) {
        const hash = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          storedSalt + pinInput
        );
        if (hash !== storedHash) {
          setError(i18n.t('wrongPIN'));
          setPinInput('');
          return;
        }
      }
    } else if (confirmText.trim() !== 'DELETE') {
      setError(i18n.t('typeDELETE'));
      return;
    }

    setBusy(true);
    try {
      await clearAllTransactions();
      await SecureStore.deleteItemAsync('pin_hash');
      await SecureStore.deleteItemAsync('pin_salt');
      await useSettingsStore.getState().reset();
      setLanguage('en');
      useLockStore.getState().unlock();
      await useDashboardStore.getState().reload();
      onCleared();
      onClose();
    } catch {
      setError(
        language === 'bn'
          ? 'ডেটা মুছে ফেলা যায়নি।'
          : 'Could not clear all data.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.dialog, shadow.md]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Feather
                name="alert-triangle"
                size={18}
                color={colors.expense}
                style={styles.titleIcon}
              />
              <Text style={styles.title}>{i18n.t('clearAllData')}</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel={i18n.t('cancel')}
            >
              <Feather name="x" size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          {step === 1 ? (
            <>
              <Text style={styles.bodyText}>{i18n.t('clearConfirm')}</Text>
              <Text style={styles.subPrompt}>{i18n.t('exportFirst')}</Text>

              <View style={styles.verticalActions}>
                <Button
                  label={
                    language === 'bn'
                      ? 'প্রথমে JSON ব্যাকআপ নিন'
                      : 'Export JSON backup first'
                  }
                  icon="download"
                  variant="secondary"
                  onPress={handleExportFirst}
                  loading={busy}
                />
                <View style={styles.rowActions}>
                  <Button
                    label={i18n.t('cancel')}
                    variant="secondary"
                    onPress={onClose}
                    style={styles.flexButton}
                  />
                  <Button
                    label={language === 'bn' ? 'এগিয়ে যান' : 'Continue'}
                    variant="destructive"
                    onPress={() => setStep(2)}
                    style={styles.flexButton}
                  />
                </View>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.bodyText}>
                {pinEnabled
                  ? language === 'bn'
                    ? 'সব ডেটা মুছে ফেলতে আপনার ৪ সংখ্যার পিন দিন।'
                    : 'Enter your 4-digit PIN to permanently delete all data.'
                  : i18n.t('typeDELETE')}
              </Text>

              {pinEnabled ? (
                <TextInput
                  value={pinInput}
                  onChangeText={(text) => {
                    setPinInput(text.replace(/[^0-9]/g, '').slice(0, 4));
                    setError('');
                  }}
                  placeholder="••••"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={4}
                  style={[styles.input, styles.pinInput]}
                  autoFocus
                />
              ) : (
                <TextInput
                  value={confirmText}
                  onChangeText={(text) => {
                    setConfirmText(text);
                    setError('');
                  }}
                  placeholder="DELETE"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.input}
                  autoFocus
                />
              )}

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <View style={styles.rowActions}>
                <Button
                  label={i18n.t('cancel')}
                  variant="secondary"
                  onPress={onClose}
                  style={styles.flexButton}
                />
                <Button
                  label={i18n.t('delete')}
                  variant="destructive"
                  onPress={handleConfirmClear}
                  loading={busy}
                  style={styles.flexButton}
                />
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleIcon: {
    marginRight: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.expense,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    lineHeight: typography.sizes.base * typography.lineHeights.normal,
    marginBottom: spacing.md,
  },
  subPrompt: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
    marginBottom: spacing.base,
  },
  verticalActions: {
    gap: spacing.md,
  },
  rowActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.base,
  },
  flexButton: {
    flex: 1,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    height: 44,
    paddingHorizontal: spacing.md,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  pinInput: {
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.expense,
    marginTop: spacing.xs,
  },
});
