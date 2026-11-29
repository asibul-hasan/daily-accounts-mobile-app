import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

interface UseAppStateOptions {
  /** Callback fired when the app returns from background after the timeout. */
  lock: () => void;
  /** Seconds in background before triggering lock. Default 30. */
  timeoutSeconds?: number;
}

/**
 * Listens for AppState changes. If the app was in the background for longer
 * than `timeoutSeconds`, calls `lock()` when it comes back to the foreground.
 */
export function useAppState({
  lock,
  timeoutSeconds = 30,
}: UseAppStateOptions) {
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    const handleChange = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        // Only record the initial timestamp so iOS `background -> inactive -> active`
        // transitions on resume do not overwrite the original background time.
        if (backgroundedAt.current === null) {
          backgroundedAt.current = Date.now();
        }
      } else if (nextState === 'active' && backgroundedAt.current !== null) {
        const elapsed = (Date.now() - backgroundedAt.current) / 1000;
        if (elapsed > timeoutSeconds) {
          lock();
        }
        backgroundedAt.current = null;
      }
    };

    const subscription = AppState.addEventListener('change', handleChange);
    return () => subscription.remove();
  }, [lock, timeoutSeconds]);
}
