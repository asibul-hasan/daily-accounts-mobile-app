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
import { colors, radius, spacing, typography, shadow } from '@/constants/theme';
import { Button } from '@/components/ui';
import { parseAmountToPaisa } from '@/utils/format';
import i18n from '@/i18n';
import { useSettingsStore } from '@/store';

interface BudgetModalProps {
  visible: boolean;
  initialBudgetPaisa: number;
  initialWarnPercent: number;
  onClose: () => void;
  onSave: (budgetPaisa: number, warnPercent: number) => Promise<void>;
}

const THRESHOLDS = [50, 70, 80, 90] as const;

function normalizeZeroCheck(input: string): boolean {
  const banglaDigits = '০১২৩৪৫৬৭৮৯';
  let normalized = input.trim();
  if (normalized === '') return true;
  for (let i = 0; i < 10; i++) {
    normalized = normalized.replace(new RegExp(banglaDigits[i], 'g'), String(i));
  }
  normalized = normalized.replace(/[,\s]/g, '');
  const num = parseFloat(normalized);
  return !isNaN(num) && num === 0;
}

export function BudgetModal({
  visible,
  initialBudgetPaisa,
  initialWarnPercent,
  onClose,
  onSave,
}: BudgetModalProps) {
  const language = useSettingsStore((s) => s.language);
  const [amountText, setAmountText] = useState('');
  const [warnPercent, setWarnPercent] = useState<number>(80);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (initialBudgetPaisa > 0) {
        const taka = initialBudgetPaisa / 100;
        setAmountText(Number.isInteger(taka) ? String(taka) : taka.toFixed(2));
      } else {
        setAmountText('');
      }
      setWarnPercent(initialWarnPercent || 80);
      setError('');
      setSaving(false);
    }
  }, [visible, initialBudgetPaisa, initialWarnPercent]);

  const parsedBudgetPaisa = normalizeZeroCheck(amountText)
    ? 0
    : parseAmountToPaisa(amountText);
  const hasBudget = parsedBudgetPaisa !== null && parsedBudgetPaisa > 0;

  const handleSave = async () => {
    if (saving) return;
    if (normalizeZeroCheck(amountText)) {
      setSaving(true);
      try {
        await onSave(0, warnPercent);
        onClose();
      } finally {
        setSaving(false);
      }
      return;
    }

    const paisa = parseAmountToPaisa(amountText);
    if (paisa === null) {
      setError(
        language === 'bn'
          ? 'সঠিক পরিমাণ লিখুন (০ বা খালি রাখলে বাজেট মুছে যাবে)।'
          : 'Enter a valid amount (0 or empty clears the budget).'
      );
      return;
    }

    setSaving(true);
    try {
      await onSave(paisa, warnPercent);
      onClose();
    } finally {
      setSaving(false);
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
            <Text style={styles.title}>{i18n.t('monthlyBudget')}</Text>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel={i18n.t('cancel')}
            >
              <Feather name="x" size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <Text style={styles.label}>{i18n.t('amount')} (৳)</Text>
          <View style={styles.inputRow}>
            <Text style={styles.currencyPrefix}>৳</Text>
            <TextInput
              value={amountText}
              onChangeText={(text) => {
                setAmountText(text);
                setError('');
              }}
              placeholder={language === 'bn' ? 'যেমন: ১৫০০০ (বা ০)' : 'e.g. 15000 (or 0 to clear)'}
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
              autoFocus
            />
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={[styles.label, styles.thresholdLabel]}>
            {i18n.t('budgetWarning')}
          </Text>
          <View style={[styles.thresholdRow, !hasBudget && styles.disabledBlock]}>
            {THRESHOLDS.map((pct) => {
              const active = warnPercent === pct;
              return (
                <Pressable
                  key={pct}
                  disabled={!hasBudget}
                  onPress={() => setWarnPercent(pct)}
                  style={[
                    styles.thresholdChip,
                    active ? styles.chipActive : styles.chipInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active ? styles.chipTextActive : styles.chipTextInactive,
                    ]}
                  >
                    {pct}%
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.helperText}>
            {hasBudget
              ? i18n.t('alertAt', { percent: warnPercent })
              : language === 'bn'
              ? 'সতর্কতা চালু করতে বাজেট নির্ধারণ করুন।'
              : 'Set a budget amount above to enable alerts.'}
          </Text>

          <View style={styles.actions}>
            <Button
              label={i18n.t('cancel')}
              variant="secondary"
              onPress={onClose}
              style={styles.actionButton}
            />
            <Button
              label={i18n.t('save')}
              variant="primary"
              onPress={handleSave}
              loading={saving}
              style={styles.actionButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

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
    marginBottom: spacing.base,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    height: 48,
    paddingHorizontal: spacing.md,
  },
  currencyPrefix: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
    marginRight: spacing.sm,
    fontFamily: monoFont,
  },
  input: {
    flex: 1,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.expense,
    marginTop: spacing.xs,
  },
  thresholdLabel: {
    marginTop: spacing.lg,
  },
  thresholdRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  disabledBlock: {
    opacity: 0.45,
  },
  thresholdChip: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
  },
  chipInactive: {
    backgroundColor: colors.raised,
  },
  chipText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: colors.white,
  },
  chipTextInactive: {
    color: colors.textPrimary,
  },
  helperText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  actionButton: {
    flex: 1,
  },
});
