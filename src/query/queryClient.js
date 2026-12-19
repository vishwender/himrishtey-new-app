import { QueryClient, focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

// Server data cache (TanStack Query). Screens read their data through
// queries keyed by `queryKeys` (keys.js), so going back to a screen shows
// what was loaded at once and refreshes it in the background.

// One more try after a network failure or a server error, never after a
// 4xx (the request itself is wrong, or not allowed: retrying cannot help).
export function shouldRetry(failureCount, error) {
  const status = error?.status;
  return failureCount < 1 && (!status || status >= 500);
}

export function createQueryClient(options = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        // Each screen refetches when it is shown again (useRefetchOnFocus),
        // so a query mounting with cached data need not refetch as well.
        staleTime: 30 * 1000,
        ...options.queries,
      },
      mutations: { retry: false, ...options.mutations },
    },
  });
}

// "Window focus" in React Native is the app coming back to the foreground:
// active queries refetch then.
focusManager.setEventListener(handleFocus => {
  const subscription = AppState.addEventListener('change', state =>
    handleFocus(state === 'active'),
  );
  return () => subscription.remove();
});

export const queryClient = createQueryClient();
