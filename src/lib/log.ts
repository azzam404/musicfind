type LogContext = Record<string, unknown>;

/**
 * Logs an error with optional context. Per AGENTS.md: log here, then rethrow —
 * never swallow errors silently.
 */
export function logError(error: unknown, context: LogContext = {}): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  console.error(
    JSON.stringify({
      level: "error",
      time: new Date().toISOString(),
      message,
      stack,
      ...context,
    }),
  );
}
