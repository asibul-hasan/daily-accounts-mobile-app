import type { SQLiteBindValue } from 'expo-sqlite';
import { getDb } from './database';
import type { RecurringRule, Transaction } from '@/types';
import { todayStr } from '@/utils/format';
import {
  addDays,
  addWeeks,
  addMonths,
  parseISO,
  format,
  isBefore,
  isEqual,
  lastDayOfMonth,
  getDate,
} from 'date-fns';

// ── CRUD ──

export async function getRecurringRules(): Promise<RecurringRule[]> {
  const db = await getDb();
  return db.getAllAsync<RecurringRule>('SELECT * FROM recurring_rules ORDER BY id DESC');
}

export async function getActiveRecurringRules(): Promise<RecurringRule[]> {
  const db = await getDb();
  return db.getAllAsync<RecurringRule>(
    'SELECT * FROM recurring_rules WHERE active = 1 ORDER BY id DESC'
  );
}

export async function insertRecurringRule(
  rule: Omit<RecurringRule, 'id'>
): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO recurring_rules (type, amount_paisa, category, description, frequency, day_of_month, start_date, next_run, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [rule.type, rule.amount_paisa, rule.category, rule.description, rule.frequency, rule.day_of_month, rule.start_date, rule.next_run, rule.active]
  );
  return result.lastInsertRowId;
}

export async function updateRecurringRule(
  id: number,
  rule: Partial<Omit<RecurringRule, 'id'>>
): Promise<void> {
  const db = await getDb();
  const fields: string[] = [];
  const values: SQLiteBindValue[] = [];

  for (const [key, value] of Object.entries(rule)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }

  if (fields.length === 0) return;
  values.push(id);
  await db.runAsync(
    `UPDATE recurring_rules SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteRecurringRule(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM recurring_rules WHERE id = ?', [id]);
}

// ── Generation logic ──

function advanceDate(current: Date, frequency: 'daily' | 'weekly' | 'monthly', dayOfMonth: number | null): Date {
  switch (frequency) {
    case 'daily':
      return addDays(current, 1);
    case 'weekly':
      return addWeeks(current, 1);
    case 'monthly': {
      const next = addMonths(current, 1);
      if (dayOfMonth) {
        const lastDay = getDate(lastDayOfMonth(next));
        const targetDay = Math.min(dayOfMonth, lastDay);
        return new Date(next.getFullYear(), next.getMonth(), targetDay);
      }
      return next;
    }
  }
}

/**
 * Process all active recurring rules, inserting transactions for every
 * missed date up to and including today. Returns the count of generated
 * transactions.
 *
 * All inserts + next_run updates for a rule happen inside a transaction, so
 * an interrupted run can never leave "half-processed" state (inserted
 * transactions whose next_run wasn't advanced → duplicates on next launch).
 */
export async function processRecurringRules(): Promise<number> {
  const db = await getDb();
  const rules = await getActiveRecurringRules();
  const today = parseISO(todayStr());
  let generated = 0;

  for (const rule of rules) {
    let nextRun = parseISO(rule.next_run);

    if (!isBefore(nextRun, today) && !isEqual(nextRun, today)) {
      continue; // nothing due — skip without touching the DB
    }

    await db.withTransactionAsync(async () => {
      while (isBefore(nextRun, today) || isEqual(nextRun, today)) {
        const dateStr = format(nextRun, 'yyyy-MM-dd');

        // Idempotency guard: never insert a duplicate for the same rule+date.
        const existing = await db.getFirstAsync<{ c: number }>(
          `SELECT COUNT(*) as c FROM transactions
           WHERE recurring_id = ? AND date = ?`,
          [rule.id, dateStr]
        );
        if ((existing?.c ?? 0) === 0) {
          await db.runAsync(
            `INSERT INTO transactions (type, amount_paisa, category, description, date, notes, recurring_id)
             VALUES (?, ?, ?, ?, ?, '', ?)`,
            [rule.type, rule.amount_paisa, rule.category, rule.description, dateStr, rule.id]
          );
          generated++;
        }

        nextRun = advanceDate(nextRun, rule.frequency, rule.day_of_month);
      }

      await db.runAsync(
        'UPDATE recurring_rules SET next_run = ? WHERE id = ?',
        [format(nextRun, 'yyyy-MM-dd'), rule.id]
      );
    });
  }

  return generated;
}

export async function getActiveRuleCount(): Promise<number> {
  const db = await getDb();
  const result = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM recurring_rules WHERE active = 1'
  );
  return result?.count ?? 0;
}
