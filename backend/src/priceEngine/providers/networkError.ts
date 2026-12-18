/**
 * Extracts actionable OS/socket cause details from Node fetch (Undici) TypeError wrappers
 * so logs explain why `fetch failed` (e.g. ENOTFOUND, ECONNRESET, UND_ERR_CONNECT_TIMEOUT).
 */
export function formatNetworkError(err: unknown): string {
  if (!(err instanceof Error)) {
    return typeof err === 'string' && err.trim() ? err : 'Upstream request failed';
  }

  const parts: string[] = [];
  const baseMessage = err.message || err.name || 'Error';
  parts.push(baseMessage);

  const cause = (err as Error & { cause?: unknown }).cause;
  const causeDetail = extractCauseDetail(cause);
  if (causeDetail && !baseMessage.includes(causeDetail)) {
    parts.push(`(${causeDetail})`);
  }

  return parts.join(' ');
}

function extractCauseDetail(cause: unknown, depth = 0): string | null {
  if (!cause || depth > 3) return null;

  if (cause instanceof AggregateError && Array.isArray(cause.errors) && cause.errors.length > 0) {
    const inner = cause.errors
      .slice(0, 2)
      .map((item) => extractCauseDetail(item, depth + 1) ?? (item instanceof Error ? item.message : String(item)))
      .filter(Boolean);
    return inner.length > 0 ? inner.join('; ') : cause.message || null;
  }

  if (typeof cause === 'object') {
    const record = cause as {
      code?: unknown;
      message?: unknown;
      name?: unknown;
      cause?: unknown;
    };
    const code = typeof record.code === 'string' && record.code ? record.code : null;
    const msg = typeof record.message === 'string' && record.message ? record.message : null;
    const nested = record.cause ? extractCauseDetail(record.cause, depth + 1) : null;

    const segments = [code, msg, nested].filter((val, idx, arr): val is string => {
      if (!val) return false;
      return arr.indexOf(val) === idx;
    });
    if (segments.length > 0) {
      return segments.join(': ');
    }
  }

  if (typeof cause === 'string' && cause.trim()) {
    return cause.trim();
  }

  return null;
}
