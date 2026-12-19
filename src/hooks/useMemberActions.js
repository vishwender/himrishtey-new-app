import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ToastAndroid } from 'react-native';

import {
  SHORTLIST_ADDED_MESSAGE,
  interestAction,
  memberActionState,
} from '../components/home/memberActions';
import { useRelationActions, useRelationOverrides } from '../query/relations';
import { memberKey } from '../screens/home/discoverFeed';

// Send Interest / Cancel Interest and Shortlist / Remove on member cards
// that stay on screen (Search results, the Activities lists), one action at
// a time, through the relation mutations (query/relations.js). A card's
// state is the API's fields with the cached relations over them
// (memberActionState), so a change made on any screen shows here too.
// Cancelling an interest asks first; removing from the shortlist asks first
// only with `confirmRemove`. `onShortlistRemoved(member)` runs after a
// removal. Returns {stateFor(member), toggleInterest(member),
// toggleShortlist(member), busyMember}.
export default function useMemberActions({
  confirmRemove = false,
  onShortlistRemoved,
} = {}) {
  const overrideFor = useRelationOverrides();
  const actions = useRelationActions();
  const [busyMember, setBusyMember] = useState(null);
  // Synchronous lock so a double tap cannot start two actions.
  const busyRef = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const stateFor = useCallback(
    member => memberActionState(member, overrideFor(member)),
    [overrideFor],
  );

  const run = async (member, work, failureTitle) => {
    const id = Number(member?.id);
    if (!Number.isInteger(id) || id <= 0 || busyRef.current) {
      return;
    }
    const key = memberKey(member);
    busyRef.current = true;
    setBusyMember(key);
    try {
      await work(id);
    } catch (err) {
      if (alive.current) {
        Alert.alert(failureTitle, err?.message || 'Please try again.');
      }
    } finally {
      busyRef.current = false;
      if (alive.current) {
        setBusyMember(null);
      }
    }
  };

  const toggleInterest = member => {
    const state = stateFor(member);
    const { action } = interestAction(state.interestStatus);
    if (action === 'send') {
      run(
        member,
        id => actions.sendInterest(id),
        'Unable to send interest',
      );
    } else if (action === 'cancel' && state.interestId) {
      Alert.alert(
        'Cancel interest?',
        'Your pending interest will be withdrawn.',
        [
          { text: 'Keep', style: 'cancel' },
          {
            text: 'Cancel Interest',
            style: 'destructive',
            onPress: () =>
              run(
                member,
                id =>
                  actions.cancelInterest({
                    otherId: id,
                    interestId: state.interestId,
                  }),
                'Unable to cancel interest',
              ),
          },
        ],
      );
    }
  };

  const remove = member =>
    run(
      member,
      async id => {
        await actions.removeShortlist(id);
        if (alive.current) {
          onShortlistRemoved?.(member);
        }
      },
      'Unable to remove',
    );

  const toggleShortlist = member => {
    if (!stateFor(member).shortlisted) {
      run(
        member,
        async id => {
          await actions.addShortlist(id);
          ToastAndroid.show(SHORTLIST_ADDED_MESSAGE, ToastAndroid.LONG);
        },
        'Unable to shortlist',
      );
    } else if (confirmRemove) {
      Alert.alert(
        'Remove from shortlist?',
        'This profile will be removed from your shortlist.',
        [
          { text: 'Keep', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => remove(member),
          },
        ],
      );
    } else {
      remove(member);
    }
  };

  return { stateFor, toggleInterest, toggleShortlist, busyMember };
}
