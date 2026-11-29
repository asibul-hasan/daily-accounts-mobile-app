import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getCategoriesForType } from '@/constants/categories';
import { parseAmountToPaisa, formatDate, todayStr } from '@/utils/format';
import { Button, IconButton } from '@/components/ui';
import { DatePickerModal } from './DatePickerModal';
import i18n from '@/i18n';
import type { Transaction } from '@/types';

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

function normalizeBanglaDigits(input: string): string {
  let out = input;
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(BANGLA_DIGITS[i], 'g'), String(i));
  }
  return out;
}

const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z
    .string()
    .refine((v) => {
      const cleaned = normalizeBanglaDigits(v).replace(/[,\s]/g, '');
      if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(cleaned)) return false;
      return parseAmountToPaisa(v) !== null;
    }, 'Enter a valid amount up to ৳99,99,999.99'),
  category: z.string().min(1),
  description: z.string().max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string(),
});

export type TransactionFormValues = z.infer<typeof transactionSchema>;

interface TransactionFormProps {
  initialTransaction?: Transaction | null;
  defaultType?: 'income' | 'expense';
  language?: 'en' | 'bn';
  saving?: boolean;
  onSubmitForm: (values: TransactionFormValues, paisa: number) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

function formatInitialAmount(paisa: number): string {
  if (paisa % 100 === 0) return String(paisa / 100);
  return (paisa / 100).toFixed(2);
}

export function TransactionForm({
  initialTransaction,
  defaultType = 'expense',
  language = 'en',
  saving = false,
  onSubmitForm,
  onDelete,
  onClose,
  onDirtyChange,
}: TransactionFormProps) {
  const isEdit = Boolean(initialTransaction);
  const initialType = initialTransaction?.type ?? defaultType;
  const initialCategories = getCategoriesForType(initialType);

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: initialType,
      amount: initialTransaction
        ? formatInitialAmount(initialTransaction.amount_paisa)
        : '',
      category:
        initialTransaction?.category ?? initialCategories[0]?.key ?? 'food',
      description: initialTransaction?.description ?? '',
      date: initialTransaction?.date ?? todayStr(),
      notes: initialTransaction?.notes ?? '',
    },
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const currentType = watch('type');
  const currentCategory = watch('category');
  const currentDate = watch('date');
  const currentDescription = watch('description') ?? '';

  const categories = getCategoriesForType(currentType);
  const typeColor = currentType === 'income' ? colors.income : colors.expense;

  const handleSwitchType = (nextType: 'income' | 'expense') => {
    if (nextType === currentType) return;
    setValue('type', nextType, { shouldDirty: true });
    const nextCats = getCategoriesForType(nextType);
    if (nextCats.length > 0) {
      setValue('category', nextCats[0].key, { shouldDirty: true, shouldValidate: true });
    }
  };

  const handleSavePress = handleSubmit(async (values) => {
    const paisa = parseAmountToPaisa(values.amount);
    if (paisa === null) return;
    await onSubmitForm(values, paisa);
  });

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Fixed modal header */}
      <View style={styles.header}>
        <IconButton
          icon="x"
          onPress={onClose}
          color={colors.textPrimary}
          accessibilityLabel={i18n.t('cancel')}
        />
        <Text style={styles.headerTitle}>
          {isEdit ? i18n.t('editTransaction') : i18n.t('addTransaction')}
        </Text>
        <Pressable
          onPress={handleSavePress}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveBtn,
            { backgroundColor: typeColor },
            pressed && styles.saveBtnPressed,
            saving && styles.saveBtnDisabled,
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.saveBtnText}>{i18n.t('save')}</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Income / Expense Toggle */}
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => handleSwitchType('expense')}
            style={[
              styles.toggleBtn,
              currentType === 'expense'
                ? { backgroundColor: colors.expense }
                : styles.toggleInactive,
            ]}
          >
            <Feather
              name="arrow-up-right"
              size={18}
              color={currentType === 'expense' ? colors.white : colors.textMuted}
            />
            <Text
              style={[
                styles.toggleText,
                currentType === 'expense'
                  ? styles.toggleTextActive
                  : styles.toggleTextInactive,
              ]}
            >
              {i18n.t('expense')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleSwitchType('income')}
            style={[
              styles.toggleBtn,
              currentType === 'income'
                ? { backgroundColor: colors.income }
                : styles.toggleInactive,
            ]}
          >
            <Feather
              name="arrow-down-left"
              size={18}
              color={currentType === 'income' ? colors.white : colors.textMuted}
            />
            <Text
              style={[
                styles.toggleText,
                currentType === 'income'
                  ? styles.toggleTextActive
                  : styles.toggleTextInactive,
              ]}
            >
              {i18n.t('income')}
            </Text>
          </Pressable>
        </View>

        {/* Amount Input */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{i18n.t('amount')}</Text>
          <Controller
            control={control}
            name="amount"
            render={({ field: { onChange, onBlur, value } }) => (
              <View
                style={[
                  styles.inputContainer,
                  styles.amountContainer,
                  focusedField === 'amount' && { borderColor: colors.accent },
                  errors.amount && { borderColor: colors.expense },
                ]}
              >
                <Text style={[styles.takaPrefix, { color: typeColor }]}>৳</Text>
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  onFocus={() => setFocusedField('amount')}
                  onBlur={() => {
                    setFocusedField(null);
                    onBlur();
                  }}
                  placeholder="0.00"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  style={[styles.amountInput, { color: typeColor }]}
                  autoFocus={!isEdit}
                  returnKeyType="next"
                />
              </View>
            )}
          />
          {errors.amount && (
            <Text style={styles.errorText}>{errors.amount.message}</Text>
          )}
        </View>

        {/* Category Chips */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{i18n.t('category')}</Text>
          <View style={styles.chipGrid}>
            {categories.map((cat) => {
              const active = currentCategory === cat.key;
              const label = language === 'bn' ? cat.bn : cat.en;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() =>
                    setValue('category', cat.key, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  style={[
                    styles.chip,
                    active ? styles.chipActive : styles.chipInactive,
                  ]}
                >
                  <Feather
                    name={cat.icon as React.ComponentProps<typeof Feather>['name']}
                    size={16}
                    color={active ? colors.white : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      active ? styles.chipTextActive : styles.chipTextInactive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errors.category && (
            <Text style={styles.errorText}>{errors.category.message}</Text>
          )}
        </View>

        {/* Description */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>{i18n.t('description')}</Text>
            <Text style={styles.charCount}>{currentDescription.length}/60</Text>
          </View>
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                value={value}
                onChangeText={onChange}
                onFocus={() => setFocusedField('description')}
                onBlur={() => {
                  setFocusedField(null);
                  onBlur();
                }}
                maxLength={60}
                placeholder={i18n.t('description')}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  focusedField === 'description' && styles.inputFocused,
                  errors.description && styles.inputError,
                ]}
              />
            )}
          />
          {errors.description && (
            <Text style={styles.errorText}>{errors.description.message}</Text>
          )}
        </View>

        {/* Date Picker */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{i18n.t('date')}</Text>
          <Pressable
            onPress={() => setDatePickerOpen(true)}
            style={[
              styles.input,
              styles.dateRow,
              datePickerOpen && styles.inputFocused,
            ]}
          >
            <Feather name="calendar" size={18} color={colors.textMuted} />
            <Text style={styles.dateValue}>
              {formatDate(currentDate, language)}
            </Text>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* Notes */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{i18n.t('notes')}</Text>
          <Controller
            control={control}
            name="notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                value={value}
                onChangeText={onChange}
                onFocus={() => setFocusedField('notes')}
                onBlur={() => {
                  setFocusedField(null);
                  onBlur();
                }}
                placeholder={i18n.t('notes')}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={[
                  styles.input,
                  styles.notesInput,
                  focusedField === 'notes' && styles.inputFocused,
                ]}
              />
            )}
          />
        </View>

        {/* Delete Button in Edit Mode */}
        {isEdit && onDelete && (
          <View style={styles.deleteSection}>
            <Button
              label={i18n.t('delete')}
              variant="destructive"
              icon="trash-2"
              onPress={onDelete}
              disabled={saving}
            />
          </View>
        )}
      </ScrollView>

      <DatePickerModal
        visible={datePickerOpen}
        value={currentDate}
        language={language}
        onSelect={(nextDate) =>
          setValue('date', nextDate, { shouldDirty: true, shouldValidate: true })
        }
        onClose={() => setDatePickerOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  headerTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  saveBtn: {
    height: 36,
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  saveBtnPressed: {
    opacity: 0.85,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.white,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing['3xl'],
    gap: spacing.base,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  toggleInactive: {
    backgroundColor: colors.raised,
  },
  toggleText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
  },
  toggleTextActive: {
    color: colors.white,
  },
  toggleTextInactive: {
    color: colors.textSecondary,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
  },
  charCount: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  amountContainer: {
    height: 56,
  },
  takaPrefix: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginRight: spacing.sm,
  },
  amountInput: {
    flex: 1,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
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
  inputFocused: {
    borderColor: colors.accent,
  },
  inputError: {
    borderColor: colors.expense,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateValue: {
    flex: 1,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
  },
  notesInput: {
    height: 96,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    gap: spacing.sm,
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
  },
  chipTextActive: {
    color: colors.white,
  },
  chipTextInactive: {
    color: colors.textPrimary,
  },
  errorText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.expense,
  },
  deleteSection: {
    marginTop: spacing.sm,
  },
});
