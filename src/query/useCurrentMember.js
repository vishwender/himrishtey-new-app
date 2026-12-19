import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getCurrentMember } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { queryKeys } from './keys';

// The signed-in member's profile (`profile`, getCurrentMember), one cached
// query shared by the screens that show it. Read only: it never replaces
// the session's `user` (screens show that until this loads). A profile for
// another member counts as failed, with an empty message, so each screen
// shows its own.
export default function useCurrentMember(options) {
  const { user } = useAuth();
  const memberId = user?.id;
  return useQuery({
    queryKey: queryKeys.currentMember(memberId),
    queryFn: async () => {
      const member = await getCurrentMember();
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      return member;
    },
    enabled: memberId != null,
    ...options,
  });
}

// Stores the full profile a save returned: in the session (updateUser) and
// in the shared query, so every screen showing it has the change at once.
// Works after the saving screen has closed.
export function useStoreMember() {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const memberId = user?.id;
  return useCallback(
    member => {
      updateUser(member);
      if (member && String(member.id) === String(memberId)) {
        const queryKey = queryKeys.currentMember(memberId);
        queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, member);
      }
    },
    [memberId, queryClient, updateUser],
  );
}
