import { createQueryClient } from '../src/query/queryClient';

// A fresh TanStack Query cache for one test: no retries, so a failure shows
// at once, and no clean-up timers (gcTime) for queries or mutations, which
// would keep Jest running for 5 minutes after the tests.
export default function createTestQueryClient() {
  return createQueryClient({
    queries: { retry: false, gcTime: Infinity },
    mutations: { gcTime: Infinity },
  });
}
