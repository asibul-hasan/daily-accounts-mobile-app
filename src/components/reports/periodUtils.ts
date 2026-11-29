import { Platform } from 'react-native';
import { getDb } from '@/db';
import { formatDate, formatMonthYear } from '@/utils/format';
import type { Transaction } from '@/types';

export type PeriodType = 'today' | 'week' | 'month' | 'year';

export interface PeriodRange {
  startDate: string; // inclusive YYYY-MM-DD
  endDate: string; // exclusive YYYY-MM-DD
  prevStartDate: string; // inclusive YYYY-MM-DD
  prevEndDate: string; // exclusive YYYY-MM-DD
  label: string;
  prevPeriodWord: string;
  effectiveDays: number;
}

export interface BarChartGroup {
  label: string;
  incomePaisa: number;
  expensePaisa: number;
}

export const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
}) as string;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysYmd(ymd: string, days: number): string {
  const dt = parseYmd(ymd);
  dt.setDate(dt.getDate() + days);
  return formatYmd(dt);
}

function diffDays(startYmd: string, endYmd: string): number {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / msPerDay));
}

export function getPeriodRange(
  period: PeriodType,
  offset: number,
  weekStart: 'saturday' | 'sunday',
  language: 'en' | 'bn',
): PeriodRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayYmd = formatYmd(today);

  if (period === 'today') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const startDate = formatYmd(start);
    const endDate = addDaysYmd(startDate, 1);
    const prevStartDate = addDaysYmd(startDate, -1);
    const prevEndDate = startDate;
    return {
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      label: formatDate(startDate, language),
      prevPeriodWord: language === 'bn' ? 'গতকাল' : 'yesterday',
      effectiveDays: 1,
    };
  }

  if (period === 'week') {
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const daysSinceStart = weekStart === 'saturday' ? (dayOfWeek + 1) % 7 : dayOfWeek;
    const baseStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - daysSinceStart + offset * 7,
    );
    const startDate = formatYmd(baseStart);
    const endDate = addDaysYmd(startDate, 7);
    const lastDayInclusive = addDaysYmd(startDate, 6);
    const prevStartDate = addDaysYmd(startDate, -7);
    const prevEndDate = startDate;

    const startLabel = formatDate(startDate, language).replace(/,\s*\d{4}$/, '');
    const endLabel = formatDate(lastDayInclusive, language);

    const effectiveDays =
      todayYmd >= startDate && todayYmd < endDate
        ? Math.min(7, diffDays(startDate, addDaysYmd(todayYmd, 1)))
        : 7;

    return {
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      label: `${startLabel} – ${endLabel}`,
      prevPeriodWord: language === 'bn' ? 'গত সপ্তাহ' : 'last week',
      effectiveDays,
    };
  }

  if (period === 'month') {
    const target = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const year = target.getFullYear();
    const month = target.getMonth();
    const startDate = formatYmd(new Date(year, month, 1));
    const endDate = formatYmd(new Date(year, month + 1, 1));
    const prevStartDate = formatYmd(new Date(year, month - 1, 1));
    const prevEndDate = startDate;

    const totalDays = diffDays(startDate, endDate);
    const effectiveDays =
      todayYmd >= startDate && todayYmd < endDate
        ? Math.min(totalDays, diffDays(startDate, addDaysYmd(todayYmd, 1)))
        : totalDays;

    return {
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      label: formatMonthYear(year, month, language),
      prevPeriodWord: language === 'bn' ? 'গত মাস' : 'last month',
      effectiveDays,
    };
  }

  // year
  const year = today.getFullYear() + offset;
  const startDate = `${year}-01-01`;
  const endDate = `${year + 1}-01-01`;
  const prevStartDate = `${year - 1}-01-01`;
  const prevEndDate = startDate;
  const totalDays = diffDays(startDate, endDate);
  const effectiveDays =
    todayYmd >= startDate && todayYmd < endDate
      ? Math.min(totalDays, diffDays(startDate, addDaysYmd(todayYmd, 1)))
      : totalDays;

  return {
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    label: String(year),
    prevPeriodWord: language === 'bn' ? 'গত বছর' : 'last year',
    effectiveDays,
  };
}

export async function getTransactionsByDateRange(
  startDate: string,
  endDate: string,
): Promise<Transaction[]> {
  const db = await getDb();
  return db.getAllAsync<Transaction>(
    'SELECT * FROM transactions WHERE date >= ? AND date < ? ORDER BY date DESC, created_at DESC',
    [startDate, endDate],
  );
}

function getLocalHour(createdAt: string): number {
  if (!createdAt) return 9;
  const normalized = createdAt.includes('T')
    ? createdAt
    : `${createdAt.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return 9;
  return parsed.getHours();
}

export function buildBarChartGroups(
  period: PeriodType,
  startDate: string,
  endDate: string,
  transactions: Transaction[],
  weekStart: 'saturday' | 'sunday',
  language: 'en' | 'bn',
): BarChartGroup[] {
  if (period === 'today') {
    const am: BarChartGroup = { label: 'AM', incomePaisa: 0, expensePaisa: 0 };
    const pm: BarChartGroup = { label: 'PM', incomePaisa: 0, expensePaisa: 0 };

    for (const tx of transactions) {
      const hour = getLocalHour(tx.created_at);
      const bucket = hour < 12 ? am : pm;
      if (tx.type === 'income') {
        bucket.incomePaisa += tx.amount_paisa;
      } else {
        bucket.expensePaisa += tx.amount_paisa;
      }
    }
    return [am, pm];
  }

  if (period === 'week') {
    const labelsSatEn = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const labelsSunEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const labelsSatBn = ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র'];
    const labelsSunBn = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];

    const labels =
      language === 'bn'
        ? weekStart === 'saturday'
          ? labelsSatBn
          : labelsSunBn
        : weekStart === 'saturday'
          ? labelsSatEn
          : labelsSunEn;

    const groups: BarChartGroup[] = labels.map((label) => ({
      label,
      incomePaisa: 0,
      expensePaisa: 0,
    }));

    const dateToIndex = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      dateToIndex.set(addDaysYmd(startDate, i), i);
    }

    for (const tx of transactions) {
      const idx = dateToIndex.get(tx.date);
      if (idx === undefined) continue;
      if (tx.type === 'income') {
        groups[idx].incomePaisa += tx.amount_paisa;
      } else {
        groups[idx].expensePaisa += tx.amount_paisa;
      }
    }

    return groups;
  }

  if (period === 'month') {
    const daysInMonth = diffDays(startDate, endDate);
    const buckets: { startDay: number; endDay: number; label: string }[] = [
      { startDay: 1, endDay: 7, label: '1–7' },
      { startDay: 8, endDay: 14, label: '8–14' },
      { startDay: 15, endDay: 21, label: '15–21' },
      { startDay: 22, endDay: 28, label: '22–28' },
    ];
    if (daysInMonth > 28) {
      buckets.push({
        startDay: 29,
        endDay: daysInMonth,
        label: daysInMonth === 29 ? '29' : `29–${daysInMonth}`,
      });
    }

    const groups: BarChartGroup[] = buckets.map((b) => ({
      label: b.label,
      incomePaisa: 0,
      expensePaisa: 0,
    }));

    for (const tx of transactions) {
      const dayNum = Number(tx.date.slice(8, 10));
      const idx = Math.min(groups.length - 1, Math.floor((dayNum - 1) / 7));
      if (idx < 0) continue;
      if (tx.type === 'income') {
        groups[idx].incomePaisa += tx.amount_paisa;
      } else {
        groups[idx].expensePaisa += tx.amount_paisa;
      }
    }

    return groups;
  }

  // year
  const monthsEn = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthsBn = [
    'জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন',
    'জুলাই', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে',
  ];
  const monthLabels = language === 'bn' ? monthsBn : monthsEn;

  const groups: BarChartGroup[] = monthLabels.map((label) => ({
    label,
    incomePaisa: 0,
    expensePaisa: 0,
  }));

  for (const tx of transactions) {
    const monthIndex = Number(tx.date.slice(5, 7)) - 1;
    if (monthIndex < 0 || monthIndex > 11) continue;
    if (tx.type === 'income') {
      groups[monthIndex].incomePaisa += tx.amount_paisa;
    } else {
      groups[monthIndex].expensePaisa += tx.amount_paisa;
    }
  }

  return groups;
}
