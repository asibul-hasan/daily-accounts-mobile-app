import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Switch,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { z } from 'zod';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getCategoriesForType } from '@/constants/categories';
import { CategoryChip, Button } from '@/components/ui';
import {
  insertRecurringRule,
  updateRecurringRule,
  processRecurringRules,
} from '@/db';
import { useSettingsStore, useDashboardStore } from '@/store';
import { parseAmountToPaisa, todayStr } from '@/utils/format';
import i18n from '@/i18n';
import type { RecurringRule } from '@/types';

const recurringSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z
    .string()
    .refine((v) => parseAmountToPaisa(v) !== null, 'Invalid amount'),
  category: z.string().min(1),
  description: z.string().max(60).optional().default(''),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
});

interface RecurringFormModalProps {
  visible: boolean;
  rule: RecurringRule | null;
  onClose: () => void;
  onSaved: () => void;
}

const FREQUENCIES: { key: 'daily' | 'weekly' | 'monthly'; labelKey: string }[] = [
  { key: 'daily', labelKey: 'daily' },
  { key: 'weekly', labelKey: 'weekly' },
  { key: 'monthly', labelKey: 'monthly' },
];

export function RecurringFormModal({
  visible,
  rule,
  onClose,
  onSaved,
}: RecurringFormModalProps) {
  const language = useSettingsStore((s) => s.language);

  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(getCategoriesForType('expense')[0].key);
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [startDate, setStartDate] = useState(todayStr());
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (rule) {
        setType(rule.type);
        const taka = rule.amount_paisa / 100;
        setAmount(Number.isInteger(taka) ? String(taka) : taka.toFixed(2));
        setCategory(rule.category);
        setDescription(rule.description);
        setFrequency(rule.frequency);
        setStartDate(rule.start_date);
        setActive(rule.active === 1);
      } else {
        setType('expense');
        setAmount('');
        setCategory(getCategoriesForType('expense')[0].key);
        setDescription('');
        setFrequency('monthly');
        setStartDate(todayStr());
        setActive(true);
      }
      setError('');
      setSaving(false);
    }
  }, [visible, rule]);

  const handleTypeChange = (nextType: 'income' | 'expense') => {
    if (nextType === type) return;
    setType(nextType);
    setCategory(getCategoriesForType(nextType)[0].key);
  };

  const handleSave = async () => {
    if (saving) return;

    const result = recurringSchema.safeParse({
      type,
      amount,
      category,
      description: description.trim(),
      frequency,
      startDate: startDate.trim(),
    });

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Invalid input');
      return;
    }

    const parsedDate = new Date(result.data.startDate + 'T00:00:00');
    if (isNaN(parsedDate.getTime())) {
      setError(
        language === 'bn'
          ? 'সঠিক তারিখ দিন (YYYY-MM-DD)'
          : 'Enter a valid date (YYYY-MM-DD)'
      );
      return;
    }

    const amountPaisa = parseAmountToPaisa(result.data.amount);
    if (amountPaisa === null) {
      setError(language === 'bn' ? 'সঠিক পরিমাণ দিন' : 'Invalid amount');
      return;
    }

    const dayOfMonth =
      frequency === 'monthly'
        ? parseInt(result.data.startDate.split('-')[2], 10)
        : null;

    setSaving(true);
    try {
      let effectiveNextRun = result.data.startDate;

      if (rule) {
        const startChanged = rule.start_date !== result.data.startDate;
        effectiveNextRun = startChanged ? result.data.startDate : rule.next_run;
        await updateRecurringRule(rule.id, {
          type,
          amount_paisa: amountPaisa,
          category,
          description: result.data.description,
          frequency,
          day_of_month: dayOfMonth,
          start_date: result.data.startDate,
          next_run: effectiveNextRun,
          active: active ? 1 : 0,
        });
      } else {
        await insertRecurringRule({
          type,
          amount_paisa: amountPaisa,
          category,
          description: result.data.description,
          frequency,
          day_of_month: dayOfMonth,
          start_date: result.data.startDate,
          next_run: result.data.startDate,
          active: active ? 1 : 0,
        });
      }

      if (active && effectiveNextRun <= todayStr()) {
        await processRecurringRules();
        await useDashboardStore.getState().reload();
      }

      onSaved();
      onClose();
    } catch {
      setError(
        language === 'bn'
          ? 'সংরক্ষণ করা যায়নি।'
          : 'Could not save recurring rule.'
      );
    } finally {
      setSaving(false);
    }
  };

  const categories = getCategoriesForType(type);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel={i18n.t('cancel')}
            >
              <Feather name="x" size={20} color={colors.textPrimary} />
            </Pressable>
            <Text style={styles.headerTitle}>
              {rule
                ? language === 'bn'
                  ? 'পুনরাবৃত্ত নিয়ম সম্পাদনা'
                  : 'Edit recurring rule'
                : language === 'bn'
                ? 'নতুন পুনরাবৃত্ত নিয়ম'
                : 'Add recurring rule'}
            </Text>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={styles.saveHeaderBtn}
            >
              <Text style={styles.saveHeaderText}>{i18n.t('save')}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {/* Income / Expense toggle */}
            <View style={styles.typeToggle}>
              <Pressable
                onPress={() => handleTypeChange('expense')}
                style={[
                  styles.typeTab,
                  type === 'expense' && styles.typeTabExpense,
                ]}
              >
                <Text
                  style={[
                    styles.typeTabText,
                    type === 'expense' && styles.typeTabTextActive,
                  ]}
                >
                  {i18n.t('expense')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleTypeChange('income')}
                style={[
                  styles.typeTab,
                  type === 'income' && styles.typeTabIncome,
                ]}
              >
                <Text
                  style={[
                    styles.typeTabText,
                    type === 'income' && styles.typeTabTextActive,
                  ]}
                >
                  {i18n.t('income')}
                </Text>
              </Pressable>
            </View>

            {/* Amount */}
            <Text style={styles.label}>{i18n.t('amount')} (৳)</Text>
            <View style={styles.amountInputRow}>
              <Text style={styles.currencyPrefix}>৳</Text>
              <TextInput
                value={amount}
                onChangeText={(text) => {
                  setAmount(text);
                  setError('');
                }}
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                style={styles.amountInput}
              />
            </View>

            {/* Category */}
            <Text style={styles.label}>{i18n.t('category')}</Text>
            <View style={styles.categoryWrap}>
              {categories.map((cat) => (
                <CategoryChip
                  key={cat.key}
                  category={cat}
                  active={category === cat.key}
                  onPress={() => setCategory(cat.key)}
                  language={language}
                />
              ))}
            </View>

            {/* Description */}
            <Text style={styles.label}>{i18n.t('description')}</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              maxLength={60}
              placeholder={
                language === 'bn'
                  ? 'ঐচ্ছিক (যেমন: বাড়ি ভাড়া)'
                  : 'Optional (e.g. House rent)'
              }
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />

            {/* Frequency */}
            <Text style={styles.label}>{i18n.t('frequency')}</Text>
            <View style={styles.freqRow}>
              {FREQUENCIES.map((item) => {
                const selected = frequency === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setFrequency(item.key)}
                    style={[
                      styles.freqChip,
                      selected ? styles.freqActive : styles.freqInactive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.freqText,
                        selected ? styles.freqTextActive : styles.freqTextInactive,
                      ]}
                    >
                      {i18n.t(item.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Start Date */}
            <Text style={styles.label}>{i18n.t('startDate')}</Text>
            <View style={styles.dateRow}>
              <TextInput
                value={startDate}
                onChangeText={(text) => {
                  setStartDate(text);
                  setError('');
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.dateInput]}
              />
              <Pressable
                onPress={() => setStartDate(todayStr())}
                style={styles.todayBtn}
              >
                <Text style={styles.todayBtnText}>{i18n.t('today')}</Text>
              </Pressable>
            </View>

            {/* Active toggle */}
            <View style={styles.activeRow}>
              <Text style={styles.activeLabel}>{i18n.t('active')}</Text>
              <Switch
                value={active}
                onValueChange={setActive}
                trackColor={{ false: colors.raised, true: colors.accent }}
                thumbColor={colors.white}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.footerBtn}>
              <Button
                label={i18n.t('save')}
                variant="primary"
                onPress={handleSave}
                loading={saving}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  saveHeaderBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  saveHeaderText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.accent,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.raised,
    borderRadius: radius.md,
    padding: 4,
    marginBottom: spacing.lg,
  },
  typeTab: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTabExpense: {
    backgroundColor: colors.expense,
  },
  typeTabIncome: {
    backgroundColor: colors.income,
  },
  typeTabText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
  },
  typeTabTextActive: {
    color: colors.white,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
    marginTop: spacing.base,
    marginBottom: spacing.sm,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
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
  amountInput: {
    flex: 1,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    height: 44,
    paddingHorizontal: spacing.md,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  freqRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  freqChip: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freqActive: {
    backgroundColor: colors.accent,
  },
  freqInactive: {
    backgroundColor: colors.raised,
  },
  freqText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
  freqTextActive: {
    color: colors.white,
  },
  freqTextInactive: {
    color: colors.textPrimary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateInput: {
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  todayBtn: {
    height: 44,
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtnText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  activeLabel: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  errorText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.expense,
    marginTop: spacing.md,
  },
  footerBtn: {
    marginTop: spacing.xl,
  },
});
