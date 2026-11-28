// Categories — each with Bangla and English labels.
// Using Feather icon names from @expo/vector-icons.

export interface Category {
  key: string;
  en: string;
  bn: string;
  icon: string; // Feather icon name
}

export const expenseCategories: Category[] = [
  { key: 'food', en: 'Food', bn: 'খাবার', icon: 'coffee' },
  { key: 'transport', en: 'Transport', bn: 'যাতায়াত', icon: 'truck' },
  { key: 'shopping', en: 'Shopping', bn: 'কেনাকাটা', icon: 'shopping-bag' },
  { key: 'bills', en: 'Bills', bn: 'বিল', icon: 'file-text' },
  { key: 'medical', en: 'Medical', bn: 'চিকিৎসা', icon: 'activity' },
  { key: 'education', en: 'Education', bn: 'শিক্ষা', icon: 'book-open' },
  { key: 'entertainment', en: 'Entertainment', bn: 'বিনোদন', icon: 'film' },
  { key: 'other_expense', en: 'Other', bn: 'অন্যান্য', icon: 'more-horizontal' },
];

export const incomeCategories: Category[] = [
  { key: 'salary', en: 'Salary', bn: 'বেতন', icon: 'briefcase' },
  { key: 'business', en: 'Business', bn: 'ব্যবসা', icon: 'trending-up' },
  { key: 'freelancing', en: 'Freelancing', bn: 'ফ্রিল্যান্সিং', icon: 'monitor' },
  { key: 'investment', en: 'Investment', bn: 'বিনিয়োগ', icon: 'bar-chart-2' },
  { key: 'other_income', en: 'Other', bn: 'অন্যান্য', icon: 'more-horizontal' },
];

export function getCategoriesForType(type: 'income' | 'expense'): Category[] {
  return type === 'income' ? incomeCategories : expenseCategories;
}

export function getCategoryByKey(key: string): Category | undefined {
  return [...expenseCategories, ...incomeCategories].find((c) => c.key === key);
}
