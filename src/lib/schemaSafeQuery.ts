import { supabase } from './supabase';

type QueryResult<T> = { data: T[] | null; error: Error | null };

/**
 * Try multiple column sets until one succeeds (handles partial Supabase schemas).
 */
export async function safeSelect<T = Record<string, unknown>>(
  table: string,
  columnSets: string[],
  options?: {
    order?: { column: string; ascending?: boolean }[];
    limit?: number;
    eq?: { column: string; value: string };
    maybeSingle?: boolean;
  },
): Promise<QueryResult<T>> {
  let lastError: Error | null = null;

  for (const columns of columnSets) {
    let query = supabase.from(table).select(columns);

    if (options?.eq) {
      query = query.eq(options.eq.column, options.eq.value);
    }

    if (options?.order) {
      for (const o of options.order) {
        query = query.order(o.column, { ascending: o.ascending ?? true });
      }
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    let result = options?.maybeSingle ? await query.maybeSingle() : await query;

    if (result.error && options?.order) {
      let retryQuery = supabase.from(table).select(columns);
      if (options?.eq) retryQuery = retryQuery.eq(options.eq.column, options.eq.value);
      if (options?.limit) retryQuery = retryQuery.limit(options.limit);
      result = options?.maybeSingle ? await retryQuery.maybeSingle() : await retryQuery;
    }

    if (!result.error) {
      const data = options?.maybeSingle
        ? result.data
          ? [result.data as T]
          : []
        : (result.data as T[] | null);
      return { data, error: null };
    }

    lastError = new Error(result.error.message);
  }

  return { data: null, error: lastError };
}

/**
 * Try inserting row variants until one succeeds.
 */
export async function safeInsert<T extends Record<string, unknown>>(
  table: string,
  rowVariants: T[],
): Promise<{ id: string | null; error: Error | null }> {
  let lastError: Error | null = null;

  for (const row of rowVariants) {
    const cleaned = Object.fromEntries(
      Object.entries(row).filter(([, v]) => v !== undefined),
    );

    const { data, error } = await supabase.from(table).insert([cleaned]).select('id').single();

    if (!error && data?.id) {
      return { id: data.id as string, error: null };
    }

    lastError = new Error(error?.message ?? 'Insert failed');
  }

  return { id: null, error: lastError };
}

/**
 * Try update payloads until one succeeds (non-fatal partial updates).
 */
export async function safeUpdate(
  table: string,
  projectId: string,
  updateVariants: Record<string, unknown>[],
): Promise<{ error: Error | null }> {
  for (const patch of updateVariants) {
    const cleaned = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined),
    );
    if (Object.keys(cleaned).length === 0) continue;

    const { error } = await supabase.from(table).update(cleaned).eq('id', projectId);
    if (!error) return { error: null };
  }

  return { error: new Error('All update variants failed') };
}

export const PROJECT_SELECT_SETS = [
  'id, title, client, deadline, budget_min, budget_max, status, compliance_score, win_probability, created_at, uploaded_at, name, currency',
  'id, title, client, deadline, budget_min, budget_max, status, compliance_score, win_probability, created_at',
  'id, title, deadline, created_at',
  '*',
];

export const PROJECT_METRICS_SELECT_SETS = [
  'id, status, compliance_score, win_probability',
  'id, status',
  'id, title, created_at',
  'id',
];
