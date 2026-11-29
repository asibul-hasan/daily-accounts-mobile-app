import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDb, processRecurringRules } from '@/db';
import { useSettingsStore, useLockStore } from '@/store';
import { setLanguage } from '@/i18n';
import { useAppState } from '@/hooks';
import { colors } from '@/constants/theme';
import LockScreen from '@/components/lock/LockScreen';

export default function RootLayout() {
  const [dbReady, setDbReady] = useState(false);
  const settingsLoaded = useSettingsStore((s) => s.loaded);
  const loadSettings = useSettingsStore((s) => s.load);
  const pinEnabled = useSettingsStore((s) => s.pinEnabled);
  const language = useSettingsStore((s) => s.language);
  const isLocked = useLockStore((s) => s.isLocked);
  const lock = useLockStore((s) => s.lock);
  const coldStartChecked = useRef(false);

  // Initialize DB, load settings, and run recurring rules on mount
  useEffect(() => {
    (async () => {
      try {
        await getDb();
        await loadSettings();
        await processRecurringRules();
      } catch (err) {
        console.error('Failed to initialize app:', err);
      } finally {
        setDbReady(true);
      }
    })();
  }, [loadSettings]);

  // Sync i18n language with persisted setting
  useEffect(() => {
    if (settingsLoaded) {
      setLanguage(language);
    }
  }, [settingsLoaded, language]);

  // Lock once on cold start if PIN is enabled
  useEffect(() => {
    if (settingsLoaded && !coldStartChecked.current) {
      coldStartChecked.current = true;
      if (pinEnabled) {
        lock();
      }
    }
  }, [settingsLoaded, pinEnabled, lock]);

  // Lock when returning from background after > 30s
  const handleBackgroundLock = useCallback(() => {
    if (pinEnabled) {
      lock();
    }
  }, [pinEnabled, lock]);

  useAppState({ lock: handleBackgroundLock, timeoutSeconds: 30 });

  if (!dbReady || !settingsLoaded) {
    return null;
  }

  if (pinEnabled && isLocked) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <LockScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(modals)" options={{ presentation: 'modal' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
