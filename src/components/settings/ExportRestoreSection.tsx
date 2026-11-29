import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { z } from 'zod';
import { colors, radius, spacing, typography, shadow } from '@/constants/theme';
import {
  getAllTransactions,
  insertTransaction,
  clearAllTransactions,
  getRecurringRules,
  insertRecurringRule,
} from '@/db';
import { useSettingsStore, useDashboardStore } from '@/store';
import { todayStr } from '@/utils/format';
import i18n, { setLanguage } from '@/i18n';
import type { Transaction } from '@/types';

const backupTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount_paisa: z.number().int().positive(),
  category: z.string().min(1),
  description: z.string().optional().default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().optional().default(''),
  recurring_id: z.number().int().nullable().optional().default(null),
});

const backupRecurringSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount_paisa: z.number().int().positive(),
  category: z.string().min(1),
  description: z.string().optional().default(''),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  day_of_month: z.number().int().min(1).max(31).nullable().optional().default(null),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  next_run: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  active: z.number().int().min(0).max(1).optional().default(1),
});

const backupSettingsSchema = z
  .object({
    monthlyBudgetPaisa: z.number().int().min(0).optional(),
    warnPercent: z.number().int().min(1).max(100).optional(),
    language: z.enum(['en', 'bn']).optional(),
    weekStart: z.enum(['saturday', 'sunday']).optional(),
    lastRecurringRunDate: z.string().optional(),
  })
  .optional();

const backupFileSchema = z.object({
  version: z.number().optional(),
  exportedAt: z.string().optional(),
  transactions: z.array(backupTransactionSchema),
  recurringRules: z.array(backupRecurringSchema).optional().default([]),
  settings: backupSettingsSchema,
});

type ParsedBackup = z.infer<typeof backupFileSchema>;

async function fetchAllTransactionsForExport(): Promise<Transaction[]> {
  const pageSize = 500;
  let offset = 0;
  const all: Transaction[] = [];
  while (true) {
    const batch = await getAllTransactions(undefined, offset, pageSize);
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

function escapeCsvField(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportBackupJson(): Promise<string | null> {
  const [transactions, recurringRules] = await Promise.all([
    fetchAllTransactionsForExport(),
    getRecurringRules(),
  ]);
  const s = useSettingsStore.getState();
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    transactions,
    recurringRules,
    settings: {
      monthlyBudgetPaisa: s.monthlyBudgetPaisa,
      warnPercent: s.warnPercent,
      pinEnabled: s.pinEnabled,
      biometricEnabled: s.biometricEnabled,
      language: s.language,
      lastRecurringRunDate: s.lastRecurringRunDate,
      weekStart: s.weekStart,
    },
  };

  const fileUri = `${FileSystem.cacheDirectory}my-daily-accounts-backup-${todayStr()}.json`;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: i18n.t('exportData'),
    });
  }
  return fileUri;
}

interface ExportRestoreSectionProps {
  visible: boolean;
  onClose: () => void;
  onFeedback: (message: string, variant: 'success' | 'error') => void;
  onDataChanged: () => void;
}

export function ExportRestoreSection({
  visible,
  onClose,
  onFeedback,
  onDataChanged,
}: ExportRestoreSectionProps) {
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleExportCsv = async () => {
    if (busyAction) return;
    setBusyAction('csv');
    try {
      const transactions = await fetchAllTransactionsForExport();
      const header = [
        'id',
        'date',
        'type',
        'category',
        'description',
        'amount_taka',
        'amount_paisa',
        'notes',
        'created_at',
      ].join(',');

      const rows = transactions.map((tx) =>
        [
          escapeCsvField(tx.id),
          escapeCsvField(tx.date),
          escapeCsvField(tx.type),
          escapeCsvField(tx.category),
          escapeCsvField(tx.description),
          escapeCsvField((tx.amount_paisa / 100).toFixed(2)),
          escapeCsvField(tx.amount_paisa),
          escapeCsvField(tx.notes),
          escapeCsvField(tx.created_at),
        ].join(',')
      );

      const csv = '\uFEFF' + [header, ...rows].join('\n');
      const fileUri = `${FileSystem.cacheDirectory}my-daily-accounts-${todayStr()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: i18n.t('exportData'),
        });
      }
      onFeedback(
        language === 'bn' ? 'CSV রপ্তানি সম্পন্ন হয়েছে' : 'CSV exported',
        'success'
      );
      onClose();
    } catch {
      onFeedback(
        language === 'bn' ? 'CSV রপ্তানি ব্যর্থ হয়েছে' : 'Failed to export CSV',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = async () => {
    if (busyAction) return;
    setBusyAction('json');
    try {
      await exportBackupJson();
      onFeedback(
        language === 'bn' ? 'JSON ব্যাকআপ সম্পন্ন হয়েছে' : 'JSON backup exported',
        'success'
      );
      onClose();
    } catch {
      onFeedback(
        language === 'bn' ? 'JSON ব্যাকআপ ব্যর্থ হয়েছে' : 'Failed to export JSON',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportPdf = () => {
    onClose();
    router.push('/reports');
  };

  const applyRestore = async (parsed: ParsedBackup, mode: 'merge' | 'replace') => {
    setBusyAction('restore');
    try {
      if (mode === 'replace') {
        await clearAllTransactions();
        for (const rule of parsed.recurringRules) {
          await insertRecurringRule({
            type: rule.type,
            amount_paisa: rule.amount_paisa,
            category: rule.category,
            description: rule.description,
            frequency: rule.frequency,
            day_of_month: rule.day_of_month,
            start_date: rule.start_date,
            next_run: rule.next_run,
            active: rule.active,
          });
        }
        for (const tx of parsed.transactions) {
          await insertTransaction({
            type: tx.type,
            amount_paisa: tx.amount_paisa,
            category: tx.category,
            description: tx.description,
            date: tx.date,
            notes: tx.notes,
            recurring_id: tx.recurring_id,
          });
        }
        if (parsed.settings) {
          const pinHash = await SecureStore.getItemAsync('pin_hash');
          const safePatch = {
            ...parsed.settings,
            ...(pinHash ? {} : { pinEnabled: false, biometricEnabled: false }),
          };
          await useSettingsStore.getState().update(safePatch);
          if (parsed.settings.language) {
            setLanguage(parsed.settings.language);
          }
        }
      } else {
        const [existingTxs, existingRules] = await Promise.all([
          fetchAllTransactionsForExport(),
          getRecurringRules(),
        ]);

        const txKey = (t: {
          date: string;
          type: string;
          amount_paisa: number;
          category: string;
          description: string;
        }) => `${t.date}|${t.type}|${t.amount_paisa}|${t.category}|${t.description}`;

        const ruleKey = (r: {
          type: string;
          amount_paisa: number;
          category: string;
          description: string;
          frequency: string;
          start_date: string;
        }) =>
          `${r.type}|${r.amount_paisa}|${r.category}|${r.description}|${r.frequency}|${r.start_date}`;

        const existingTxSet = new Set(existingTxs.map(txKey));
        const existingRuleSet = new Set(existingRules.map(ruleKey));

        for (const rule of parsed.recurringRules) {
          if (!existingRuleSet.has(ruleKey(rule))) {
            await insertRecurringRule({
              type: rule.type,
              amount_paisa: rule.amount_paisa,
              category: rule.category,
              description: rule.description,
              frequency: rule.frequency,
              day_of_month: rule.day_of_month,
              start_date: rule.start_date,
              next_run: rule.next_run,
              active: rule.active,
            });
          }
        }

        for (const tx of parsed.transactions) {
          if (!existingTxSet.has(txKey(tx))) {
            await insertTransaction({
              type: tx.type,
              amount_paisa: tx.amount_paisa,
              category: tx.category,
              description: tx.description,
              date: tx.date,
              notes: tx.notes,
              recurring_id: tx.recurring_id,
            });
          }
        }
      }

      await useDashboardStore.getState().reload();
      onDataChanged();
      onFeedback(
        language === 'bn' ? 'ব্যাকআপ পুনরুদ্ধার সম্পন্ন হয়েছে' : 'Backup restored',
        'success'
      );
      onClose();
    } catch {
      onFeedback(
        language === 'bn' ? 'পুনরুদ্ধার ব্যর্থ হয়েছে' : 'Failed to restore backup',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async () => {
    if (busyAction) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;

      const raw = await FileSystem.readAsStringAsync(result.assets[0].uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const json: unknown = JSON.parse(raw);
      const parsed = backupFileSchema.safeParse(json);
      if (!parsed.success) {
        onFeedback(
          language === 'bn' ? 'অবৈধ ব্যাকআপ ফাইল' : 'Invalid backup file format',
          'error'
        );
        return;
      }

      const count = parsed.data.transactions.length;
      Alert.alert(
        i18n.t('restore'),
        language === 'bn'
          ? `${count}টি লেনদেন পাওয়া গেছে। বর্তমান ডেটার সাথে একত্রিত করবেন নাকি প্রতিস্থাপন করবেন?`
          : `Found ${count} transactions. Merge with existing data or replace all data?`,
        [
          { text: i18n.t('cancel'), style: 'cancel' },
          {
            text: i18n.t('merge'),
            onPress: () => void applyRestore(parsed.data, 'merge'),
          },
          {
            text: i18n.t('replace'),
            style: 'destructive',
            onPress: () => void applyRestore(parsed.data, 'replace'),
          },
        ]
      );
    } catch {
      onFeedback(
        language === 'bn' ? 'ব্যাকআপ ফাইল পড়া যায়নি' : 'Could not read backup file',
        'error'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.dialog, shadow.md]}>
          <View style={styles.header}>
            <Text style={styles.title}>{i18n.t('exportData')}</Text>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel={i18n.t('cancel')}
            >
              <Feather name="x" size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.optionsList}>
            <Pressable
              onPress={handleExportCsv}
              disabled={busyAction !== null}
              style={({ pressed }) => [
                styles.optionRow,
                styles.optionBorder,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.iconBox}>
                <Feather name="file-text" size={18} color={colors.textMuted} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>{i18n.t('csv')}</Text>
                <Text style={styles.optionSub}>
                  {language === 'bn'
                    ? 'স্প্রেডশিটের জন্য সব লেনদেন'
                    : 'All transactions for spreadsheets'}
                </Text>
              </View>
              {busyAction === 'csv' ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Feather name="share-2" size={18} color={colors.textMuted} />
              )}
            </Pressable>

            <Pressable
              onPress={handleExportJson}
              disabled={busyAction !== null}
              style={({ pressed }) => [
                styles.optionRow,
                styles.optionBorder,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.iconBox}>
                <Feather name="download" size={18} color={colors.textMuted} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>{i18n.t('json')}</Text>
                <Text style={styles.optionSub}>
                  {language === 'bn'
                    ? 'সম্পূর্ণ ব্যাকআপ (লেনদেন, পুনরাবৃত্ত ও সেটিংস)'
                    : 'Full backup (transactions, recurring & settings)'}
                </Text>
              </View>
              {busyAction === 'json' ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Feather name="share-2" size={18} color={colors.textMuted} />
              )}
            </Pressable>

            <Pressable
              onPress={handleExportPdf}
              disabled={busyAction !== null}
              style={({ pressed }) => [
                styles.optionRow,
                styles.optionBorder,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.iconBox}>
                <Feather name="printer" size={18} color={colors.textMuted} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>{i18n.t('pdf')}</Text>
                <Text style={styles.optionSub}>
                  {language === 'bn'
                    ? 'নির্বাচিত সময়ের জন্য রিপোর্ট তৈরি করুন'
                    : 'Generate formatted report from Reports tab'}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>

            <Pressable
              onPress={handleRestore}
              disabled={busyAction !== null}
              style={({ pressed }) => [
                styles.optionRow,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.iconBox}>
                <Feather name="upload" size={18} color={colors.accent} />
              </View>
              <View style={styles.optionText}>
                <Text style={[styles.optionTitle, styles.accentTitle]}>
                  {i18n.t('restore')}
                </Text>
                <Text style={styles.optionSub}>
                  {language === 'bn'
                    ? 'JSON ব্যাকআপ ফাইল থেকে পুনরুদ্ধার করুন'
                    : 'Import from a JSON backup file'}
                </Text>
              </View>
              {busyAction === 'restore' ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Feather name="folder" size={18} color={colors.accent} />
              )}
            </Pressable>
          </View>

          <View style={styles.reminderBox}>
            <Feather
              name="info"
              size={16}
              color={colors.textMuted}
              style={styles.reminderIcon}
            />
            <Text style={styles.reminderText}>
              {language === 'bn'
                ? 'এই অ্যাপ সম্পূর্ণ অফলাইন। আপনার হিসাব নিরাপদ রাখতে মাসে অন্তত একবার JSON ব্যাকআপ সংরক্ষণ করুন।'
                : 'Your data stays on this device only. Export a JSON backup monthly to keep a safe copy.'}
            </Text>
          </View>
        </View>
      </View>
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
  optionsList: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    overflow: 'hidden',
  },
  optionRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.bg,
  },
  optionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  pressed: {
    backgroundColor: colors.raised,
  },
  iconBox: {
    width: 24,
    alignItems: 'center',
    marginRight: spacing.md,
  },
  optionText: {
    flex: 1,
    marginRight: spacing.sm,
  },
  optionTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  accentTitle: {
    color: colors.accent,
  },
  optionSub: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: 2,
  },
  reminderBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.raised,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.base,
  },
  reminderIcon: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  reminderText: {
    flex: 1,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    lineHeight: typography.sizes.xs * typography.lineHeights.normal,
  },
});
