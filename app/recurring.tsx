import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  Switch,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getCategoryByKey } from '@/constants/categories';
import {
  Card,
  AmountDisplay,
  EmptyState,
  IconButton,
  Toast,
} from '@/components/ui';
import { RecurringFormModal } from '@/components/settings';
import {
  getRecurringRules,
  updateRecurringRule,
  deleteRecurringRule,
} from '@/db';
import { useSettingsStore } from '@/store';
import { formatDate } from '@/utils/format';
import i18n from '@/i18n';
import type { RecurringRule } from '@/types';

export default function RecurringScreen() {
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);

  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    variant: 'success' | 'error';
  }>({ visible: false, message: '', variant: 'success' });

  const loadRules = useCallback(async () => {
    try {
      const list = await getRecurringRules();
      setRules(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRules();
    }, [loadRules])
  );

  const showToast = (message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ visible: true, message, variant });
  };

  const handleToggleActive = async (rule: RecurringRule, nextActive: boolean) => {
    await updateRecurringRule(rule.id, { active: nextActive ? 1 : 0 });
    await loadRules();
  };

  const handleDelete = (rule: RecurringRule) => {
    Alert.alert(
      i18n.t('delete'),
      language === 'bn'
        ? 'এই পুনরাবৃত্ত নিয়মটি মুছে ফেলবেন? পূর্বের লেনদেনগুলো থেকে যাবে।'
        : 'Delete this recurring rule? Past transactions will not be deleted.',
      [
        { text: i18n.t('cancel'), style: 'cancel' },
        {
          text: i18n.t('delete'),
          style: 'destructive',
          onPress: async () => {
            await deleteRecurringRule(rule.id);
            await loadRules();
            showToast(
              language === 'bn' ? 'নিয়ম মুছে ফেলা হয়েছে' : 'Recurring rule deleted'
            );
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: RecurringRule }) => {
    const category = getCategoryByKey(item.category);
    const categoryLabel = category
      ? language === 'bn'
        ? category.bn
        : category.en
      : item.category;
    const title = item.description.trim() || categoryLabel;
    const freqLabel = i18n.t(item.frequency);
    const nextRunLabel = formatDate(item.next_run, language);
    const isActive = item.active === 1;

    return (
      <Card style={[styles.ruleCard, !isActive && styles.inactiveCard]}>
        <Pressable
          onPress={() => {
            setEditingRule(item);
            setModalVisible(true);
          }}
          style={styles.ruleTop}
        >
          <View style={styles.iconBox}>
            <Feather
              name={(category?.icon ?? 'repeat') as React.ComponentProps<typeof Feather>['name']}
              size={18}
              color={colors.textMuted}
            />
          </View>
          <View style={styles.ruleInfo}>
            <Text style={styles.ruleTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.ruleSub} numberOfLines={1}>
              {`${freqLabel} · ${nextRunLabel}`}
            </Text>
          </View>
          <AmountDisplay
            paisa={item.amount_paisa}
            type={item.type}
            showSign
            size="base"
          />
        </Pressable>

        <View style={styles.ruleFooter}>
          <View style={styles.switchGroup}>
            <Text style={styles.switchLabel}>{i18n.t('active')}</Text>
            <Switch
              value={isActive}
              onValueChange={(val) => void handleToggleActive(item, val)}
              trackColor={{ false: colors.raised, true: colors.accent }}
              thumbColor={colors.white}
            />
          </View>
          <IconButton
            icon="trash-2"
            size={18}
            color={colors.expense}
            onPress={() => handleDelete(item)}
            accessibilityLabel={i18n.t('delete')}
          />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={20}
          color={colors.textPrimary}
          onPress={() => router.back()}
          accessibilityLabel={i18n.t('cancel')}
        />
        <Text style={styles.headerTitle} numberOfLines={1}>
          {i18n.t('recurringTransactions')}
        </Text>
        <IconButton
          icon="plus"
          size={20}
          color={colors.accent}
          onPress={() => {
            setEditingRule(null);
            setModalVisible(true);
          }}
          accessibilityLabel="Add recurring rule"
        />
      </View>

      <View style={styles.noteBox}>
        <Feather name="info" size={16} color={colors.textMuted} style={styles.noteIcon} />
        <Text style={styles.noteText}>
          {language === 'bn'
            ? 'কোনো নিয়ম বন্ধ বা মুছে ফেললে পূর্বের তৈরি লেনদেনগুলো মুছে যায় না।'
            : 'Pausing or deleting a rule does not delete past transactions.'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : rules.length === 0 ? (
        <EmptyState
          icon="repeat"
          title={i18n.t('noneSetUp')}
          message={
            language === 'bn'
              ? 'মাসিক ভাড়া, বেতন বা নিয়মিত খরচের জন্য + চাপুন।'
              : 'Tap + to automate rent, salary, or regular expenses.'
          }
        />
      ) : (
        <FlatList
          data={rules}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <RecurringFormModal
        visible={modalVisible}
        rule={editingRule}
        onClose={() => setModalVisible(false)}
        onSaved={() => {
          void loadRules();
          showToast(
            language === 'bn'
              ? 'পুনরাবৃত্ত নিয়ম সংরক্ষিত হয়েছে'
              : 'Recurring rule saved'
          );
        }}
      />

      <Toast
        visible={toast.visible}
        message={toast.message}
        variant={toast.variant}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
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
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.raised,
    marginHorizontal: spacing.base,
    marginTop: spacing.base,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  noteIcon: {
    marginRight: spacing.sm,
  },
  noteText: {
    flex: 1,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.base,
    gap: spacing.md,
    paddingBottom: spacing['3xl'],
  },
  ruleCard: {
    padding: spacing.base,
  },
  inactiveCard: {
    opacity: 0.7,
  },
  ruleTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 24,
    alignItems: 'center',
    marginRight: spacing.md,
  },
  ruleInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  ruleTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  ruleSub: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textMuted,
    marginTop: 2,
  },
  ruleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  switchGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  switchLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
});
