// Money formatting for Bangladeshi taka — Indian/Bangladeshi digit grouping.
// All amounts stored as integer paisa internally.

/**
 * Format paisa to display taka with Bangladeshi digit grouping.
 * ৳1,25,000.00 uses the Indian grouping: last 3 digits, then groups of 2.
 */
export function formatMoney(paisa: number, showSign = false): string {
  const taka = Math.abs(paisa) / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(taka);

  const sign = paisa < 0 ? '−' : showSign && paisa > 0 ? '+' : '';
  return `${sign}৳${formatted}`;
}

/**
 * Format paisa as a compact number (no decimals) for charts.
 */
export function formatMoneyCompact(paisa: number): string {
  const taka = Math.abs(paisa) / 100;
  if (taka >= 10000000) return `৳${(taka / 10000000).toFixed(1)}Cr`;
  if (taka >= 100000) return `৳${(taka / 100000).toFixed(1)}L`;
  if (taka >= 1000) return `৳${(taka / 1000).toFixed(1)}K`;
  return `৳${Math.round(taka)}`;
}

/**
 * Parse a user-entered amount string (supports Bangla digits) to paisa.
 * Returns null if invalid.
 */
export function parseAmountToPaisa(input: string): number | null {
  // Convert Bangla digits to English
  const banglaDigits = '০১২৩৪৫৬৭৮৯';
  let normalized = input;
  for (let i = 0; i < 10; i++) {
    normalized = normalized.replace(new RegExp(banglaDigits[i], 'g'), String(i));
  }

  // Remove commas and whitespace
  normalized = normalized.replace(/[,\s]/g, '');

  const num = parseFloat(normalized);
  if (isNaN(num) || num <= 0 || num > 9999999.99) return null;

  // Round to 2 decimal places and convert to paisa
  return Math.round(num * 100);
}

/**
 * Format a date string for display.
 */
export function formatDate(dateStr: string, language: 'en' | 'bn' = 'en'): string {
  const date = new Date(dateStr + 'T00:00:00');
  const months_en = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const months_bn = [
    'জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন',
    'জুলাই', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে',
  ];
  const months = language === 'bn' ? months_bn : months_en;
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${month} ${day}, ${year}`;
}

/**
 * Format month-year for headers.
 */
export function formatMonthYear(year: number, month: number, language: 'en' | 'bn' = 'en'): string {
  const months_en = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const months_bn = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];
  const months = language === 'bn' ? months_bn : months_en;
  return `${months[month]} ${year}`;
}

/**
 * Get today's date as YYYY-MM-DD.
 */
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Pluralize — handles English singular/plural.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural ?? singular + 's'}`;
}
