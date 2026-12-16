function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause =
    error.cause instanceof Error
      ? error.cause.message
      : error.cause
        ? String(error.cause)
        : "";
  return `${error.message}\n${cause}`;
}

/** Neon/serverless disconnects that usually succeed on a single retry. */
export function isTransientDbError(error: unknown): boolean {
  const text = errorText(error);
  return (
    /CONNECTION_CLOSED/i.test(text) ||
    /CONNECTION_DESTROYED/i.test(text) ||
    /terminating connection due to administrator command/i.test(text) ||
    /Connection terminated unexpectedly/i.test(text) ||
    /ECONNRESET/i.test(text) ||
    /ECONNREFUSED/i.test(text) ||
    /CONNECT_TIMEOUT/i.test(text) ||
    /ETIMEDOUT/i.test(text)
  );
}

/**
 * Retry a DB operation once when Neon closes the connection mid-query
 * (common on serverless cold paths / admin restarts).
 */
export async function withDbRetry<T>(
  operation: () => Promise<T>,
  attempts = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDbError(error) || attempt === attempts) {
        throw error;
      }
    }
  }
  throw lastError;
}
