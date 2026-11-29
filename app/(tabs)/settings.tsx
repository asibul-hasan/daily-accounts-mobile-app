import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Switch,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { Card, Toast } from '@/components/ui';
import {
  SettingRow,
  PinSetupModal,
  BudgetModal,
  ExportRestoreSection,
  ClearDataModal,
  type PinModalMode,
} from '@/components/settings';
import { getActiveRuleCount, getTransactionCount } from '@/db';
import { useSettingsStore, useDashboardStore } from '@/store';
import { formatMoney } from '@/utils/format';
import i18n, { setLanguage } from '@/i18n';

export default function SettingsScreen() {
  const router = useRouter();

  const {
    monthlyBudgetPaisa,
    warnPercent,
    pinEnabled,
    biometricEnabled,
    language,
    weekStart,
    update,
  } = useSettingsStore();

  const storeTxCount = useDashboardStore((s) => s.transactionCount);

  const [txCount, setTxCount] = useState(storeTxCount);
  const [activeRuleCount, setActiveRuleCount] = useState(0);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinModalMode>('setup');
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [clearModalVisible, setClearModalVisible] = useState(false);

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    variant: 'success' | 'error';
  }>({ visible: false, message: '', variant: 'success' });

  const refreshCounts = useCallback(async () => {
    const [count, activeRules, hasHardware, isEnrolled] = await Promise.all([
      getTransactionCount(),
      getActiveRuleCount(),
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    setTxCount(count);
    setActiveRuleCount(activeRules);
    setBiometricAvailable(hasHardware && isEnrolled);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshCounts();
    }, [refreshCounts])
  );

  const showToast = (message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ visible: true, message, variant });
  };

  const handleTogglePin = (nextValue: boolean) => {
    setPinModalMode(nextValue ? 'setup' : 'verify_disable');
    setPinModalVisible(true);
  };

  const handlePinSuccess = async () => {
    setPinModalVisible(false);
    if (pinModalMode === 'setup') {
      await update({ pinEnabled: true });
      showToast(language === 'bn' ? 'পিন লক চালু হয়েছে' : 'PIN lock enabled');
    } else if (pinModalMode === 'verify_disable') {
      await update({ pinEnabled: false, biometricEnabled: false });
      showToast(language === 'bn' ? 'পিন লক বন্ধ হয়েছে' : 'PIN lock turned off');
    } else if (pinModalMode === 'change') {
      showToast(language === 'bn' ? 'পিন পরিবর্তিত হয়েছে' : 'PIN updated');
    }
  };

  const handleToggleBiometric = async (nextValue: boolean) => {
    await update({ biometricEnabled: nextValue });
  };

  const handleLanguageChange = async (nextLang: 'en' | 'bn') => {
    if (nextLang === language) return;
    setLanguage(nextLang);
    await update({ language: nextLang });
  };

  const handleWeekStartChange = async (nextStart: 'saturday' | 'sunday') => {
    if (nextStart === weekStart) return;
    await update({ weekStart: nextStart });
  };

  const handleBudgetSave = async (budgetPaisa: number, nextWarnPercent: number) => {
    await update({
      monthlyBudgetPaisa: budgetPaisa,
      warnPercent: nextWarnPercent,
    });
    showToast(
      budgetPaisa === 0
        ? language === 'bn'
          ? 'বাজেট মুছে ফেলা হয়েছে'
          : 'Budget cleared'
        : language === 'bn'
        ? 'বাজেট সংরক্ষিত হয়েছে'
        : 'Budget saved'
    );
  };

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const transactionCountLabel =
    txCount === 1
      ? i18n.t('transactionCountOne')
      : i18n.t('transactionCount', { count: txCount });

  const recurringSubtitle =
    activeRuleCount === 0
      ? i18n.t('noneSetUp')
      : i18n.t('activeCount', { count: activeRuleCount });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{i18n.t('settings')}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Security */}
        <Text style={[styles.sectionLabel, styles.firstSectionLabel]}>
          {i18n.t('security')}
        </Text>
        <Card style={styles.card}>
          <SettingRow
            icon="lock"
            title={i18n.t('appPinLock')}
            rightElement={
              <Switch
                value={pinEnabled}
                onValueChange={handleTogglePin}
                trackColor={{ false: colors.raised, true: colors.accent }}
                thumbColor={colors.white}
              />
            }
            isLast={!pinEnabled}
          />
          {pinEnabled ? (
            <SettingRow
              icon="key"
              title={i18n.t('changePIN')}
              showChevron
              onPress={() => {
                setPinModalMode('change');
                setPinModalVisible(true);
              }}
              isLast={!biometricAvailable}
            />
          ) : null}
          {pinEnabled && biometricAvailable ? (
            <SettingRow
              icon="shield"
              title={i18n.t('biometric')}
              rightElement={
                <Switch
                  value={biometricEnabled}
                  onValueChange={(val) => void handleToggleBiometric(val)}
                  trackColor={{ false: colors.raised, true: colors.accent }}
                  thumbColor={colors.white}
                />
              }
              isLast
            />
          ) : null}
        </Card>

        {/* Budget */}
        <Text style={styles.sectionLabel}>{i18n.t('budget')}</Text>
        <Card style={styles.card}>
          <SettingRow
            icon="credit-card"
            title={i18n.t('monthlyBudget')}
            subtitle={
              monthlyBudgetPaisa > 0
                ? formatMoney(monthlyBudgetPaisa)
                : i18n.t('notSet')
            }
            showChevron
            onPress={() => setBudgetModalVisible(true)}
          />
          <SettingRow
            icon="bell"
            title={i18n.t('budgetWarning')}
            subtitle={i18n.t('alertAt', { percent: warnPercent })}
            showChevron
            disabled={monthlyBudgetPaisa === 0}
            onPress={() => setBudgetModalVisible(true)}
            isLast
          />
        </Card>

        {/* Preferences */}
        <Text style={styles.sectionLabel}>
          {language === 'bn' ? 'পছন্দসমূহ' : 'Preferences'}
        </Text>
        <Card style={styles.card}>
          <SettingRow
            icon="globe"
            title={i18n.t('language')}
            rightElement={
              <View style={styles.segmentGroup}>
                <Pressable
                  onPress={() => void handleLanguageChange('en')}
                  style={[
                    styles.segmentBtn,
                    language === 'en' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      language === 'en' && styles.segmentTextActive,
                    ]}
                  >
                    English
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleLanguageChange('bn')}
                  style={[
                    styles.segmentBtn,
                    language === 'bn' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      language === 'bn' && styles.segmentTextActive,
                    ]}
                  >
                    বাংলা
                  </Text>
                </Pressable>
              </View>
            }
          />
          <SettingRow
            icon="calendar"
            title={i18n.t('weekStart')}
            rightElement={
              <View style={styles.segmentGroup}>
                <Pressable
                  onPress={() => void handleWeekStartChange('saturday')}
                  style={[
                    styles.segmentBtn,
                    weekStart === 'saturday' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      weekStart === 'saturday' && styles.segmentTextActive,
                    ]}
                  >
                    {i18n.t('saturday')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleWeekStartChange('sunday')}
                  style={[
                    styles.segmentBtn,
                    weekStart === 'sunday' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      weekStart === 'sunday' && styles.segmentTextActive,
                    ]}
                  >
                    {i18n.t('sunday')}
                  </Text>
                </Pressable>
              </View>
            }
            isLast
          />
        </Card>

        {/* Data */}
        <Text style={styles.sectionLabel}>{i18n.t('data')}</Text>
        <Card style={styles.card}>
          <SettingRow
            icon="repeat"
            title={i18n.t('recurringTransactions')}
            subtitle={recurringSubtitle}
            showChevron
            onPress={() => router.push('/recurring')}
          />
          <SettingRow
            icon="download"
            title={i18n.t('exportData')}
            subtitle={transactionCountLabel}
            showChevron
            onPress={() => setExportModalVisible(true)}
          />
          <SettingRow
            icon="trash-2"
            title={i18n.t('clearAllData')}
            destructive
            onPress={() => setClearModalVisible(true)}
            isLast
          />
        </Card>

        {/* About */}
        <Text style={styles.sectionLabel}>{i18n.t('about')}</Text>
        <Card style={styles.card}>
          <SettingRow
            icon="info"
            title={i18n.t('appName')}
            subtitle={
              language === 'bn'
                ? 'অফলাইন ব্যক্তিগত আয় ও ব্যয় হিসাব'
                : 'Offline personal income and expense tracker'
            }
            value={`v${appVersion}`}
            isLast
          />
        </Card>
      </ScrollView>

      <PinSetupModal
        visible={pinModalVisible}
        mode={pinModalMode}
        onClose={() => setPinModalVisible(false)}
        onSuccess={() => void handlePinSuccess()}
      />

      <BudgetModal
        visible={budgetModalVisible}
        initialBudgetPaisa={monthlyBudgetPaisa}
        initialWarnPercent={warnPercent}
        onClose={() => setBudgetModalVisible(false)}
        onSave={handleBudgetSave}
      />

      <ExportRestoreSection
        visible={exportModalVisible}
        onClose={() => setExportModalVisible(false)}
        onFeedback={showToast}
        onDataChanged={() => void refreshCounts()}
      />

      <ClearDataModal
        visible={clearModalVisible}
        onClose={() => setClearModalVisible(false)}
        onFeedback={showToast}
        onCleared={() => {
          void refreshCounts();
          showToast('All data cleared');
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    backgroundColor: colors.bg,
  },
  headerTitle: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing['4xl'],
  },
  sectionLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  firstSectionLabel: {
    marginTop: spacing.xs,
  },
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  segmentGroup: {
    flexDirection: 'row',
    backgroundColor: colors.raised,
    borderRadius: radius.sm,
    padding: 2,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.sm - 2,
  },
  segmentBtnActive: {
    backgroundColor: colors.accent,
  },
  segmentText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.white,
  },
});
