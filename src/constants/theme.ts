// Theme tokens — derived from the unslop direction.
// Product: Bangladeshi personal expense tracker, practical, grounded, warm.
// World: paper ledgers and cash. Warm neutrals tinted toward paper.

export const colors = {
  // ── Warm neutral ramp (light theme) ──
  bg: '#F7F4EE',
  card: '#FDFBF7',
  raised: '#EFE9DF',
  hairline: 'rgba(31, 27, 22, 0.08)',

  textPrimary: '#1F1B16',
  textSecondary: '#5E554A',
  textMuted: '#7B7266',

  // ── Accent: teal from the original spec, toned to sit in a warm palette ──
  accent: '#0F9488',
  accentDark: '#0B7A70', // 4.5:1 on white
  accentLight: '#E6F5F3',

  // ── Semantic ──
  income: '#16A34A',
  incomeBg: '#ECFDF5',
  expense: '#DC2626',
  expenseBg: '#FEF2F2',

  // ── Surfaces ──
  white: '#FFFFFF',
  overlay: 'rgba(31, 27, 22, 0.5)',

  // ── Chart ──
  chartIncome: '#16A34A',
  chartExpense: '#E5484D',
  chartGrid: 'rgba(31, 27, 22, 0.06)',
  chartLabel: '#7B7266',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
} as const;

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 9999,
} as const;

export const typography = {
  // Interface: system default (San Francisco / Roboto)
  // Figures: tabular-nums via fontVariant
  sizes: {
    xs: 12,
    sm: 13,
    base: 15,
    lg: 18,
    xl: 24,
    '2xl': 28,
    '3xl': 32,
    '4xl': 36,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
  },
  lineHeights: {
    tight: 1.08,
    snug: 1.15,
    normal: 1.4,
    relaxed: 1.6,
  },
} as const;

export const shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;

export const motion = {
  // One easing: cubic-bezier(0.22, 1, 0.36, 1) — fast deceleration
  fast: 150,
  normal: 220,
  slow: 400,
} as const;
