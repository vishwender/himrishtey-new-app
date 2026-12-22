import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { addShortlist, sendInterest } from '../api/discoverApi';
import { cancelInterest, removeShortlist, setLiked } from '../api/memberApi';
import { useAuth } from '../context/AuthContext';
import { logEvent } from '../services/analytics';
import { queryKeys } from './keys';

// The signed-in member's relations to other members: the interest they
// sent, their shortlist and their like. Each is a cached query
// (queryKeys.memberRelation: interest {sent, interest: {id, status}},
// shortlist and like true/false), filled by the member profile's status
// checks and by the actions below, and kept for the whole session
// (MemberCacheReset). Cards (Discover, Search, the Activities lists) read
// them over the API's fields of each card (relationOverride), so a change
// made anywhere shows everywhere, and Discover leaves out members acted on.

export const NO_INTEREST = { sent: false, interest: null };

// The cached relations to `otherId`, as memberActionState's override:
// only what is known ({interestStatus, interestId} and {shortlisted}).
export function relationOverride(queryClient, memberId, otherId) {
  const read = kind =>
    queryClient.getQueryData(queryKeys.memberRelation(memberId, otherId, kind));
  const override = {};
  const interest = read('interest');
  if (interest !== undefined && interest !== null) {
    const sent = interest.sent === true;
    override.interestStatus = sent
      ? String(interest.interest?.status ?? '0')
      : null;
    override.interestId = sent ? interest.interest?.id ?? null : null;
  }
  const shortlist = read('shortlist');
  if (shortlist !== undefined && shortlist !== null) {
    override.shortlisted = Boolean(shortlist);
  }
  return override;
}

// Whether a query is one of `memberId`'s relations.
function isRelationKey(queryKey, memberId) {
  const prefix = queryKeys.memberRelations(memberId);
  return prefix.every((part, index) => queryKey[index] === part);
}

// overrideFor(member): the cached relations to a card's member (see
// relationOverride). Re-renders when any relation changes.
export function useRelationOverrides() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const [version, setVersion] = useState(0);

  useEffect(
    () =>
      queryClient.getQueryCache().subscribe(event => {
        const changed =
          event.type === 'removed' ||
          (event.type === 'updated' && event.action?.type === 'success');
        if (changed && isRelationKey(event.query.queryKey, memberId)) {
          setVersion(value => value + 1);
        }
      }),
    [queryClient, memberId],
  );

  return useCallback(
    member => relationOverride(queryClient, memberId, member?.id),
    // `version` makes a new function after every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, memberId, version],
  );
}

// The actions on another member, as mutations: each checks the API
// confirmed it, stores the new relation and marks the Activities lists and
// counts it changes as out of date (each refetches when next shown).
// Returns {sendInterest(otherId) → the API's interest, cancelInterest({otherId,
// interestId}), addShortlist(otherId), removeShortlist(otherId),
// setLike({otherId, liked}) → liked}; each rejects on failure.
export function useRelationActions() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const memberId = user?.id ?? null;

  const store = useCallback(
    (otherId, kind, value) => {
      const queryKey = queryKeys.memberRelation(memberId, otherId, kind);
      // A status check still on its way would overwrite the change.
      queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, value);
    },
    [queryClient, memberId],
  );
  const markStale = useCallback(
    keys =>
      keys.forEach(queryKey =>
        queryClient.invalidateQueries({ queryKey, refetchType: 'none' }),
      ),
    [queryClient],
  );
  const interestLists = [
    queryKeys.interests(memberId, 'sent'),
    queryKeys.activityStats(memberId),
  ];
  const shortlistLists = [
    queryKeys.activityProfiles(memberId, 'shortlisted'),
    queryKeys.shortlistCount(memberId),
  ];
  const likeLists = [
    queryKeys.activityProfiles(memberId, 'liked_profiles'),
    queryKeys.activityStats(memberId),
  ];

  const send = useMutation({
    mutationFn: async otherId => {
      const data = await sendInterest(otherId);
      if (data?.sent !== true) {
        throw new Error('The interest was not confirmed. Please try again.');
      }
      return data;
    },
    onSuccess: (data, otherId) => {
      store(otherId, 'interest', {
        sent: true,
        interest: { id: data.id ?? null, status: String(data.status ?? '0') },
      });
      markStale(interestLists);
      logEvent('send_interest');
    },
  });
  const cancel = useMutation({
    mutationFn: async ({ interestId }) => {
      if (!(await cancelInterest(interestId))) {
        throw new Error('The cancellation was not confirmed.');
      }
    },
    onSuccess: (_, { otherId }) => {
      if (otherId !== undefined && otherId !== null) {
        store(otherId, 'interest', NO_INTEREST);
      }
      markStale(interestLists);
      logEvent('cancel_interest');
    },
  });
  const shortlist = useMutation({
    mutationFn: async otherId => {
      const data = await addShortlist(otherId);
      if (data?.shortlisted !== true) {
        throw new Error('The shortlist was not confirmed. Please try again.');
      }
    },
    onSuccess: (_, otherId) => {
      store(otherId, 'shortlist', true);
      markStale(shortlistLists);
      logEvent('shortlist_add');
    },
  });
  const unshortlist = useMutation({
    mutationFn: async otherId => {
      if (await removeShortlist(otherId)) {
        throw new Error('The removal was not confirmed.');
      }
    },
    onSuccess: (_, otherId) => {
      store(otherId, 'shortlist', false);
      markStale(shortlistLists);
      logEvent('shortlist_remove');
    },
  });
  const like = useMutation({
    mutationFn: ({ otherId, liked }) => setLiked(otherId, liked),
    onSuccess: (liked, { otherId }) => {
      store(otherId, 'like', liked);
      markStale(likeLists);
      logEvent(liked ? 'like' : 'unlike');
    },
  });

  return useMemo(
    () => ({
      sendInterest: send.mutateAsync,
      cancelInterest: cancel.mutateAsync,
      addShortlist: shortlist.mutateAsync,
      removeShortlist: unshortlist.mutateAsync,
      setLike: like.mutateAsync,
    }),
    [
      send.mutateAsync,
      cancel.mutateAsync,
      shortlist.mutateAsync,
      unshortlist.mutateAsync,
      like.mutateAsync,
    ],
  );
}
