import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/constants/theme';
import {
  getTransactionById,
  insertTransaction,
  updateTransaction,
  deleteTransaction,
  getMonthSummary,
} from '@/db';
import { useDashboardStore, useSettingsStore } from '@/store';
import { Toast } from '@/components/ui';
import {
  TransactionForm,
  type TransactionFormValues,
} from '@/components/transactions';
import i18n from '@/i18n';
import type { Transaction } from '@/types';

interface BudgetAlertState {
  warned: boolean;
  exceeded: boolean;
}

async function checkBudgetThreshold(
  dateStr: string,
  monthlyBudgetPaisa: number,
  warnPercent: number
): Promise<void> {
  if (monthlyBudgetPaisa <= 0) return;

  const [yStr, mStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  if (isNaN(year) || isNaN(month)) return;

  const summary = await getMonthSummary(year, month);
  const percent = (summary.expense / monthlyBudgetPaisa) * 100;

  const storageKey = `@mda_budget_alert_${year}_${month}`;
  let state: BudgetAlertState = { warned: false, exceeded: false };
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) {
      state = { ...state, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage read failure and proceed with default state
  }

  if (percent >= 100 && !state.exceeded) {
    const next: BudgetAlertState = { warned: true, exceeded: true };
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    Alert.alert(i18n.t('budgetWarning'), i18n.t('budgetExceeded'));
  } else if (percent >= warnPercent && !state.warned) {
    const next: BudgetAlertState = { ...state, warned: true };
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    Alert.alert(
      i18n.t('budgetWarning'),
      i18n.t('budgetUsed', { percent: Math.round(percent) })
    );
  }
}

export default function AddTransactionModal() {
  const { id, type } = useLocalSearchParams<{
    id?: string;
    type?: 'income' | 'expense';
  }>();
  const router = useRouter();
  const navigation = useNavigation();

  const language = useSettingsStore((s) => s.language);
  const monthlyBudgetPaisa = useSettingsStore((s) => s.monthlyBudgetPaisa);
  const warnPercent = useSettingsStore((s) => s.warnPercent);
  const reloadDashboard = useDashboardStore((s) => s.reload);

  const numericId = id ? Number(id) : null;
  const isEdit = numericId !== null && !isNaN(numericId);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    variant: 'success' | 'error';
  }>({ visible: false, message: '', variant: 'success' });

  const isDirtyRef = useRef(false);
  const bypassGuardRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!isEdit || numericId === null) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const tx = await getTransactionById(numericId);
        if (active) {
          setTransaction(tx);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isEdit, numericId]);

  // Unsaved-changes guard on hardware back / swipe dismiss
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isDirtyRef.current || bypassGuardRef.current) {
        return;
      }
      e.preventDefault();
      Alert.alert(i18n.t('unsavedChanges'), undefined, [
        { text: i18n.t('cancel'), style: 'cancel' },
        {
          text: i18n.t('discard'),
          style: 'destructive',
          onPress: () => {
            bypassGuardRef.current = true;
            navigation.dispatch(e.data.action);
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation]);

  const handleClose = useCallback(() => {
    if (!isDirtyRef.current) {
      bypassGuardRef.current = true;
      router.back();
      return;
    }
    Alert.alert(i18n.t('unsavedChanges'), undefined, [
      { text: i18n.t('cancel'), style: 'cancel' },
      {
        text: i18n.t('discard'),
        style: 'destructive',
        onPress: () => {
          bypassGuardRef.current = true;
          router.back();
        },
      },
    ]);
  }, [router]);

  const handleSubmitForm = async (
    values: TransactionFormValues,
    paisa: number
  ) => {
    setSaving(true);
    try {
      if (isEdit && transaction) {
        await updateTransaction(transaction.id, {
          type: values.type,
          amount_paisa: paisa,
          category: values.category,
          description: values.description.trim(),
          date: values.date,
          notes: values.notes.trim(),
        });
      } else {
        await insertTransaction({
          type: values.type,
          amount_paisa: paisa,
          category: values.category,
          description: values.description.trim(),
          date: values.date,
          notes: values.notes.trim(),
          recurring_id: null,
        });
      }

      await reloadDashboard();

      if (values.type === 'expense') {
        await checkBudgetThreshold(
          values.date,
          monthlyBudgetPaisa,
          warnPercent
        );
      }

      bypassGuardRef.current = true;
      setToast({
        visible: true,
        message: i18n.t('save'),
        variant: 'success',
      });
      closeTimerRef.current = setTimeout(() => {
        router.back();
      }, 450);
    } catch {
      setToast({
        visible: true,
        message:
          language === 'bn'
            ? 'লেনদেন সংরক্ষণ করা যায়নি'
            : 'Could not save transaction',
        variant: 'error',
      });
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!transaction) return;
    Alert.alert(i18n.t('delete'), i18n.t('deleteConfirm'), [
      { text: i18n.t('cancel'), style: 'cancel' },
      {
        text: i18n.t('delete'),
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteTransaction(transaction.id);
            await reloadDashboard();
            bypassGuardRef.current = true;
            router.back();
          } catch {
            setToast({
              visible: true,
              message:
                language === 'bn'
                  ? 'লেনদেন মুছে ফেলা যায়নি'
                  : 'Could not delete transaction',
              variant: 'error',
            });
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <TransactionForm
          initialTransaction={transaction}
          defaultType={type === 'income' ? 'income' : 'expense'}
          language={language}
          saving={saving}
          onSubmitForm={handleSubmitForm}
          onDelete={isEdit && transaction ? handleDelete : undefined}
          onClose={handleClose}
          onDirtyChange={(dirty) => {
            isDirtyRef.current = dirty;
          }}
        />
      )}

      <Toast
        visible={toast.visible}
        message={toast.message}
        variant={toast.variant}
        duration={1500}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
