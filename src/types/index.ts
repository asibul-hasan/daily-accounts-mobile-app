export interface Transaction {
  id: number;
  type: 'income' | 'expense';
  amount_paisa: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  notes: string;
  recurring_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringRule {
  id: number;
  type: 'income' | 'expense';
  amount_paisa: number;
  category: string;
  description: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  day_of_month: number | null;
  start_date: string;
  next_run: string;
  active: number; // 0 or 1
}

export interface AppSettings {
  monthlyBudgetPaisa: number;
  warnPercent: number;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  language: 'en' | 'bn';
  lastRecurringRunDate: string;
  weekStart: 'saturday' | 'sunday';
}

export const defaultSettings: AppSettings = {
  monthlyBudgetPaisa: 0,
  warnPercent: 80,
  pinEnabled: false,
  biometricEnabled: false,
  language: 'en',
  lastRecurringRunDate: '',
  weekStart: 'saturday',
};

export interface DaySummary {
  date: string;
  income: number;
  expense: number;
  net: number;
}

export interface CategorySummary {
  category: string;
  total: number;
  percentage: number;
}

export interface PeriodSummary {
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
}
