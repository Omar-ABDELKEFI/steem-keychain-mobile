import {useEffect} from 'react';
import {Logger} from '@/services/logging/Logger';

/**
 * A safe async useEffect that automatically handles AbortController.
 * Prevents state updates on unmounted components or stale effect runs.
 */
export function useAsyncEffect(
  effect: (signal: AbortSignal, isMounted: () => boolean) => Promise<void> | void,
  deps: React.DependencyList,
): void {
  useEffect(() => {
    const abortController = new AbortController();
    let mounted = true;

    const isMounted = () => mounted && !abortController.signal.aborted;

    const execute = async () => {
      try {
        await effect(abortController.signal, isMounted);
      } catch (error) {
        if (mounted && !abortController.signal.aborted) {
          Logger.error('useAsyncEffect error', {
            error: error instanceof Error ? error : String(error),
          });
        }
      }
    };

    void execute();

    return () => {
      mounted = false;
      abortController.abort();
    };
    // deps are intentionally spread here — callers control memoization
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
