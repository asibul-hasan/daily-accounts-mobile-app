import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, Transaction, PeriodSummary } from '@/types';
import { defaultSettings } from '@/types';
import {
  getRecentTransactions,
  getMonthSummary,
  getTransactionCount,
} from '@/db';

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
    } catch {
      set({ loaded: true });
    }
  },

  update: async (patch) => {
    const current = get();
    const next = { ...current, ...patch };
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({
      monthlyBudgetPaisa: next.monthlyBudgetPaisa,
      warnPercent: next.warnPercent,
      pinEnabled: next.pinEnabled,
      biometricEnabled: next.biometricEnabled,
      language: next.language,
      lastRecurringRunDate: next.lastRecurringRunDate,
      weekStart: next.weekStart,
    }));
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

export const useDashboardStore = create<DashboardState>((set) => ({
  recentTransactions: [],
  monthSummary: { income: 0, expense: 0, net: 0, transactionCount: 0 },
  transactionCount: 0,
  loading: true,
  currentYear: now.getFullYear(),
  currentMonth: now.getMonth(),

  reload: async () => {
    set({ loading: true });
    const currentNow = new Date();
    const year = currentNow.getFullYear();
    const month = currentNow.getMonth();

    const [recent, summary, count] = await Promise.all([
      getRecentTransactions(5),
      getMonthSummary(year, month),
      getTransactionCount(),
    ]);

    set({
      recentTransactions: recent,
      monthSummary: summary,
      transactionCount: count,
      loading: false,
      currentYear: year,
      currentMonth: month,
    });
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
