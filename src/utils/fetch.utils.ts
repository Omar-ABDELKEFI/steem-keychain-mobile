/**
 * Shared HTTP fetch utility with deterministic timeout cancellation and optional
 * external AbortSignal forwarding.
 */

/**
 * Executes an HTTP request with a bounded timeout and optional parent cancellation signal.
 *
 * @param url - Destination URL
 * @param init - Standard RequestInit options excluding signal
 * @param timeoutMs - Timeout threshold in milliseconds
 * @param externalSignal - Optional caller AbortSignal to cancel the request early
 * @returns Resolved Fetch Response
 */
export async function fetchWithTimeout(
  url: string,
  init: Omit<RequestInit, 'signal'> = {},
  timeoutMs = 15000,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort);
    }
  }

  try {
    const signal: unknown = controller.signal;
    return await fetch(url, {
      ...init,
      signal: signal as NonNullable<RequestInit['signal']>,
    });
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
