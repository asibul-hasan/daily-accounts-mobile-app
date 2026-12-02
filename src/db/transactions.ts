import type { SQLiteBindValue } from 'expo-sqlite';
import { getDb } from './database';
import { getMonthBounds } from '@/utils/date';
import type { Transaction, PeriodSummary, CategorySummary } from '@/types';

/** Default page size for paginated transaction queries. */
export const PAGE_SIZE = 50;

// ── Insert ──

export async function insertTransaction(tx: Omit<Transaction, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO transactions (type, amount_paisa, category, description, date, notes, recurring_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [tx.type, tx.amount_paisa, tx.category, tx.description, tx.date, tx.notes, tx.recurring_id ?? null]
  );
  return result.lastInsertRowId;
}

// ── Update ──

export async function updateTransaction(id: number, tx: Partial<Omit<Transaction, 'id' | 'created_at' | 'updated_at'>>): Promise<void> {
  const db = await getDb();
  const fields: string[] = [];
  const values: SQLiteBindValue[] = [];

  if (tx.type !== undefined) { fields.push('type = ?'); values.push(tx.type); }
  if (tx.amount_paisa !== undefined) { fields.push('amount_paisa = ?'); values.push(tx.amount_paisa); }
  if (tx.category !== undefined) { fields.push('category = ?'); values.push(tx.category); }
  if (tx.description !== undefined) { fields.push('description = ?'); values.push(tx.description); }
  if (tx.date !== undefined) { fields.push('date = ?'); values.push(tx.date); }
  if (tx.notes !== undefined) { fields.push('notes = ?'); values.push(tx.notes); }

  if (fields.length === 0) return;
  fields.push("updated_at = datetime('now')");
  values.push(id);

  await db.runAsync(`UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`, values);
}

// ── Delete ──

export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
}

// ── Queries ──

export async function getRecentTransactions(limit = 5): Promise<Transaction[]> {
  const db = await getDb();
  return db.getAllAsync<Transaction>(
    'SELECT * FROM transactions ORDER BY date DESC, created_at DESC LIMIT ?',
    [limit]
  );
}

export async function getTransactionsByMonth(
  year: number,
  month: number,
  type?: 'income' | 'expense',
  offset = 0,
  limit = PAGE_SIZE,
): Promise<Transaction[]> {
  const db = await getDb();
  const { startDate, endDate } = getMonthBounds(year, month);

  let query = 'SELECT * FROM transactions WHERE date >= ? AND date < ?';
  const params: SQLiteBindValue[] = [startDate, endDate];

  if (type) {
    query += ' AND type = ?';
    params.push(type);
  }

  query += ' ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return db.getAllAsync<Transaction>(query, params);
}

export async function getAllTransactions(
  type?: 'income' | 'expense',
  offset = 0,
  limit = PAGE_SIZE,
): Promise<Transaction[]> {
  const db = await getDb();
  let query = 'SELECT * FROM transactions';
  const params: SQLiteBindValue[] = [];

  if (type) {
    query += ' WHERE type = ?';
    params.push(type);
  }

  query += ' ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return db.getAllAsync<Transaction>(query, params);
}

export async function getTransactionById(id: number): Promise<Transaction | null> {
  const db = await getDb();
  return db.getFirstAsync<Transaction>('SELECT * FROM transactions WHERE id = ?', [id]);
}

// ── Aggregates ──

export async function getMonthSummary(year: number, month: number): Promise<PeriodSummary> {
  const db = await getDb();
  const { startDate, endDate } = getMonthBounds(year, month);

  const result = await db.getFirstAsync<{
    income: number;
    expense: number;
    count: number;
  }>(
    `SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount_paisa ELSE 0 END), 0) as income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_paisa ELSE 0 END), 0) as expense,
      COUNT(*) as count
     FROM transactions
     WHERE date >= ? AND date < ?`,
    [startDate, endDate]
  );

  return {
    income: result?.income ?? 0,
    expense: result?.expense ?? 0,
    net: (result?.income ?? 0) - (result?.expense ?? 0),
    transactionCount: result?.count ?? 0,
  };
}

export async function getPeriodSummary(startDate: string, endDate: string): Promise<PeriodSummary> {
  const db = await getDb();
  const result = await db.getFirstAsync<{
    income: number;
    expense: number;
    count: number;
  }>(
    `SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount_paisa ELSE 0 END), 0) as income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_paisa ELSE 0 END), 0) as expense,
      COUNT(*) as count
     FROM transactions
     WHERE date >= ? AND date < ?`,
    [startDate, endDate]
  );

  return {
    income: result?.income ?? 0,
    expense: result?.expense ?? 0,
    net: (result?.income ?? 0) - (result?.expense ?? 0),
    transactionCount: result?.count ?? 0,
  };
}

export async function getCategoryBreakdown(startDate: string, endDate: string, type: 'income' | 'expense'): Promise<CategorySummary[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount_paisa) as total
     FROM transactions
     WHERE date >= ? AND date < ? AND type = ?
     GROUP BY category
     ORDER BY total DESC`,
    [startDate, endDate, type]
  );

  const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);
  return rows.map((r) => ({
    category: r.category,
    total: r.total,
    percentage: grandTotal > 0 ? (r.total / grandTotal) * 100 : 0,
  }));
}

/** Escape LIKE wildcards so user-typed % and _ match literally. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function searchTransactions(
  query: string,
  startDate?: string,
  endDate?: string,
  limit = 100,
): Promise<Transaction[]> {
  const db = await getDb();
  const pattern = `%${escapeLike(query)}%`;
  let sql = `SELECT * FROM transactions WHERE (description LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')`;
  const params: SQLiteBindValue[] = [pattern, pattern, pattern];

  if (startDate) {
    sql += ' AND date >= ?';
    params.push(startDate);
  }
  if (endDate) {
    sql += ' AND date < ?';
    params.push(endDate);
  }

  sql += ' ORDER BY date DESC, created_at DESC LIMIT ?';
  params.push(limit);
  return db.getAllAsync<Transaction>(sql, params);
}

export async function getTransactionCount(): Promise<number> {
  const db = await getDb();
  const result = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM transactions');
  return result?.count ?? 0;
}

export async function clearAllTransactions(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM transactions; DELETE FROM recurring_rules;');
}
