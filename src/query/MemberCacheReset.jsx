import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../context/AuthContext';
import { isMemberKey, queryKeys } from './keys';

// Drops cached server data of any account but the signed-in one, when the
// account changes and on sign out, so nothing of theirs stays in memory,
// and keeps the signed-in member's relations for the session. Renders
// nothing.
export default function MemberCacheReset() {
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.cancelQueries({
      predicate: query => !isMemberKey(query.queryKey, memberId),
    });
    queryClient.removeQueries({
      predicate: query =>
        memberId == null || !isMemberKey(query.queryKey, memberId),
    });
    // The member's relations (relations.js) are kept for the whole session:
    // they are what cards show over the API's older fields.
    if (memberId != null) {
      queryClient.setQueryDefaults(queryKeys.memberRelations(memberId), {
        gcTime: Infinity,
      });
    }
  }, [memberId, queryClient]);

  return null;
}
