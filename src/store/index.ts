import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, Transaction, PeriodSummary } from '@/types';
import { defaultSettings } from '@/types';
import {
  getRecentTransactions,
  getMonthSummary,
  getTransactionCount,
} from '@/db';
import { logError } from '@/utils/logger';

// ── Settings Store ──

interface SettingsState extends AppSettings {
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<AppSettings>) => Promise<void>;
  reset: () => Promise<void>;
}

const SETTINGS_KEY = '@mda_settings';

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...defaultSettings,
  loaded: false,

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        set({ ...defaultSettings, ...parsed, loaded: true });
      } else {
        set({ loaded: true });
      }
    } catch (err) {
      logError('settings.load', err);
      set({ loaded: true });
    }
  },

  update: async (patch) => {
    const current = get();
    const next = { ...current, ...patch };
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({
        monthlyBudgetPaisa: next.monthlyBudgetPaisa,
        warnPercent: next.warnPercent,
        pinEnabled: next.pinEnabled,
        biometricEnabled: next.biometricEnabled,
        language: next.language,
        lastRecurringRunDate: next.lastRecurringRunDate,
        weekStart: next.weekStart,
      }));
    } catch (err) {
      // Persisting failed — don't leave memory state silently diverged from
      // disk; log and still apply in-memory so the UI stays responsive.
      logError('settings.update persist', err);
    }
    set(patch);
  },

  reset: async () => {
    await AsyncStorage.removeItem(SETTINGS_KEY);
    set({ ...defaultSettings, loaded: true });
  },
}));

// ── Dashboard Store ──

interface DashboardState {
  recentTransactions: Transaction[];
  monthSummary: PeriodSummary;
  transactionCount: number;
  loading: boolean;
  currentYear: number;
  currentMonth: number;
  reload: () => Promise<void>;
}

const now = new Date();

// Request-id guard: if two reloads overlap (e.g. rapid tab focus changes),
// the older response must not overwrite the newer one.
let dashboardRequestId = 0;

export const useDashboardStore = create<DashboardState>((set) => ({
  recentTransactions: [],
  monthSummary: { income: 0, expense: 0, net: 0, transactionCount: 0 },
  transactionCount: 0,
  loading: true,
  currentYear: now.getFullYear(),
  currentMonth: now.getMonth(),

  reload: async () => {
    const reqId = ++dashboardRequestId;
    set({ loading: true });
    const currentNow = new Date();
    const year = currentNow.getFullYear();
    const month = currentNow.getMonth();

    try {
      const [recent, summary, count] = await Promise.all([
        getRecentTransactions(5),
        getMonthSummary(year, month),
        getTransactionCount(),
      ]);

      if (reqId !== dashboardRequestId) return; // a newer reload superseded us

      set({
        recentTransactions: recent,
        monthSummary: summary,
        transactionCount: count,
        loading: false,
        currentYear: year,
        currentMonth: month,
      });
    } catch (err) {
      logError('dashboard.reload', err);
      // Always clear the spinner — otherwise a DB hiccup freezes the UI.
      if (reqId === dashboardRequestId) {
        set({ loading: false });
      }
    }
  },
}));

// ── Lock Store ──

interface LockState {
  isLocked: boolean;
  failedAttempts: number;
  lockedUntil: number | null;
  lock: () => void;
  unlock: () => void;
  addFailedAttempt: () => void;
  resetAttempts: () => void;
}

export const useLockStore = create<LockState>((set, get) => ({
  isLocked: false,
  failedAttempts: 0,
  lockedUntil: null,

  lock: () => set({ isLocked: true }),
  unlock: () => set({ isLocked: false, failedAttempts: 0, lockedUntil: null }),

  addFailedAttempt: () => {
    const attempts = get().failedAttempts + 1;
    if (attempts >= 5) {
      set({
        failedAttempts: attempts,
        lockedUntil: Date.now() + 30000,
      });
    } else {
      set({ failedAttempts: attempts });
    }
  },

  resetAttempts: () => set({ failedAttempts: 0, lockedUntil: null }),
}));
