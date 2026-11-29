import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { colors, radius } from '@/constants/theme';
import { getCategoryByKey } from '@/constants/categories';
import { formatDate, formatMoney } from '@/utils/format';
import i18n from '@/i18n';
import type { CategorySummary, PeriodSummary, Transaction } from '@/types';

export interface PdfExportParams {
  periodLabel: string;
  summary: PeriodSummary;
  expenseBreakdown: CategorySummary[];
  incomeBreakdown: CategorySummary[];
  transactions: Transaction[];
  language: 'en' | 'bn';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveCategoryName(key: string, language: 'en' | 'bn'): string {
  const cat = getCategoryByKey(key);
  if (!cat) return key;
  return language === 'bn' ? cat.bn : cat.en;
}

export function buildReportHtml({
  periodLabel,
  summary,
  expenseBreakdown,
  incomeBreakdown,
  transactions,
  language,
}: PdfExportParams): string {
  const appTitle = escapeHtml(i18n.t('appName'));
  const reportTitle = escapeHtml(i18n.t('reports'));
  const periodEscaped = escapeHtml(periodLabel);
  const typeLabel = escapeHtml(language === 'bn' ? 'ধরন' : 'Type');
  const netColor = summary.net >= 0 ? '#16A34A' : '#DC2626';

  const allCategories = [
    ...expenseBreakdown.map((c) => ({ ...c, type: 'expense' as const })),
    ...incomeBreakdown.map((c) => ({ ...c, type: 'income' as const })),
  ];

  const categoryRows =
    allCategories.length > 0
      ? allCategories
          .map(
            (c) => `
        <tr>
          <td>${escapeHtml(resolveCategoryName(c.category, language))}</td>
          <td>${escapeHtml(i18n.t(c.type))}</td>
          <td class="num ${c.type}">${escapeHtml(formatMoney(c.total))}</td>
          <td class="num">${c.percentage.toFixed(1)}%</td>
        </tr>`,
          )
          .join('')
      : `<tr><td colspan="4" class="empty">${escapeHtml(i18n.t('noTransactions'))}</td></tr>`;

  const txRows =
    transactions.length > 0
      ? transactions
          .map(
            (tx) => `
        <tr>
          <td>${escapeHtml(formatDate(tx.date, language))}</td>
          <td>${escapeHtml(i18n.t(tx.type))}</td>
          <td>${escapeHtml(resolveCategoryName(tx.category, language))}</td>
          <td>${escapeHtml(tx.description || '—')}</td>
          <td class="num ${tx.type}">${escapeHtml(
            formatMoney(tx.type === 'expense' ? -tx.amount_paisa : tx.amount_paisa, true),
          )}</td>
        </tr>`,
          )
          .join('')
      : `<tr><td colspan="5" class="empty">${escapeHtml(i18n.t('noTransactions'))}</td></tr>`;

  return `<!DOCTYPE html>
<html lang="${language}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appTitle} - ${periodEscaped}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600&display=swap" rel="stylesheet" />
    <style>
      body {
        font-family: 'Noto Sans Bengali', 'Kohinoor Bangla', 'Bangla Sangam MN', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #1F1B16;
        background: #FFFFFF;
        margin: 0;
        padding: 28px;
        font-size: 13px;
        line-height: 1.45;
      }
      .header {
        border-bottom: 2px solid #0F9488;
        padding-bottom: 12px;
        margin-bottom: 20px;
      }
      .app-name {
        font-size: 12px;
        color: #5E554A;
        margin: 0 0 4px 0;
      }
      .title {
        font-size: 22px;
        font-weight: 500;
        margin: 0 0 4px 0;
      }
      .period {
        font-size: 14px;
        color: #5E554A;
        margin: 0;
      }
      .summary-grid {
        display: table;
        width: 100%;
        border-collapse: separate;
        border-spacing: 10px 0;
        margin: 0 -10px 22px -10px;
      }
      .summary-card {
        display: table-cell;
        width: 33.33%;
        background: #F7F4EE;
        border: 1px solid rgba(31, 27, 22, 0.08);
        border-radius: 8px;
        padding: 12px 14px;
      }
      .summary-label {
        font-size: 12px;
        color: #5E554A;
        margin-bottom: 4px;
      }
      .summary-val {
        font-size: 17px;
        font-weight: 500;
      }
      .income { color: #16A34A; }
      .expense { color: #DC2626; }
      h2 {
        font-size: 15px;
        font-weight: 500;
        color: #1F1B16;
        margin: 22px 0 8px 0;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 16px;
      }
      th, td {
        padding: 8px 10px;
        border-bottom: 1px solid rgba(31, 27, 22, 0.1);
        text-align: left;
      }
      th {
        background: #F7F4EE;
        color: #5E554A;
        font-weight: 500;
        font-size: 12px;
      }
      td.num, th.num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      td.empty {
        text-align: center;
        color: #7B7266;
        padding: 16px;
      }
    </style>
  </head>
  <body>
    <div class="header">
      <p class="app-name">${appTitle}</p>
      <h1 class="title">${reportTitle}</h1>
      <p class="period">${periodEscaped}</p>
    </div>

    <div class="summary-grid">
      <div class="summary-card">
        <div class="summary-label">${escapeHtml(i18n.t('income'))}</div>
        <div class="summary-val income">${escapeHtml(formatMoney(summary.income))}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">${escapeHtml(i18n.t('expense'))}</div>
        <div class="summary-val expense">${escapeHtml(formatMoney(summary.expense))}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">${escapeHtml(i18n.t('balance'))}</div>
        <div class="summary-val" style="color: ${netColor};">${escapeHtml(formatMoney(summary.net, summary.net !== 0))}</div>
      </div>
    </div>

    <h2>${escapeHtml(i18n.t('categoryBreakdown'))}</h2>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(i18n.t('category'))}</th>
          <th>${typeLabel}</th>
          <th class="num">${escapeHtml(i18n.t('amount'))}</th>
          <th class="num">%</th>
        </tr>
      </thead>
      <tbody>
        ${categoryRows}
      </tbody>
    </table>

    <h2>${escapeHtml(i18n.t('transactions'))} (${summary.transactionCount})</h2>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(i18n.t('date'))}</th>
          <th>${typeLabel}</th>
          <th>${escapeHtml(i18n.t('category'))}</th>
          <th>${escapeHtml(i18n.t('description'))}</th>
          <th class="num">${escapeHtml(i18n.t('amount'))}</th>
        </tr>
      </thead>
      <tbody>
        ${txRows}
      </tbody>
    </table>
  </body>
</html>`;
}

export async function generateAndSharePdf(params: PdfExportParams): Promise<void> {
  const html = buildReportHtml(params);
  const { uri } = await Print.printToFileAsync({
    html,
    margins: { left: 20, top: 20, right: 20, bottom: 20 },
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device');
  }

  await Sharing.shareAsync(uri, {
    UTI: '.pdf',
    mimeType: 'application/pdf',
    dialogTitle: `${i18n.t('reports')} - ${params.periodLabel}`,
  });
}

interface PdfExportButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export function PdfExportButton({
  onPress,
  loading = false,
  disabled = false,
}: PdfExportButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={i18n.t('generatePDF')}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <Feather name="file-text" size={18} color={colors.accent} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.raised,
  },
  disabled: {
    opacity: 0.45,
  },
});
