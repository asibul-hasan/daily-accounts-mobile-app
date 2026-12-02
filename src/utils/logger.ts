// Centralized error logging. Replaces silent `catch {}` bodies so failures
// are at least visible in dev logs / remote crash reporters.
//
// Wire this to Sentry/Crashlytics later by replacing the sink below — call
// sites stay unchanged.

export function logError(context: string, error?: unknown): void {
  const detail =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  console.error(`[my-daily-accounts] ${context}${detail ? ` — ${detail}` : ''}`);
}
