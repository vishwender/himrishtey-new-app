import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ToastAndroid } from 'react-native';

import { addShortlist, sendInterest } from '../api/discoverApi';
import { cancelInterest, removeShortlist } from '../api/memberApi';
import {
  SHORTLIST_ADDED_MESSAGE,
  interestAction,
  memberActionState,
} from '../components/home/memberActions';
import { memberKey } from '../screens/home/discoverFeed';
import { notifyMemberActed } from '../services/memberEvents';

// Send Interest / Cancel Interest and Shortlist / Remove on member cards
// that stay on screen (Search results, the Activities lists). Keeps this
// session's changes over the API's state (memberActionState), one action
// at a time, and tells other screens through memberEvents. Cancelling an
// interest asks first; removing from the shortlist asks first only with
// `confirmRemove`. `onShortlistRemoved(member)` runs after a removal.
// Returns {stateFor(member), toggleInterest(member),
// toggleShortlist(member), busyMember, reset()}.
export default function useMemberActions({
  confirmRemove = false,
  onShortlistRemoved,
} = {}) {
  const [overrides, setOverrides] = useState({});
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
    member => memberActionState(member, overrides[memberKey(member)]),
    [overrides],
  );

  const setOverride = (key, patch) =>
    setOverrides(previous => ({
      ...previous,
      [key]: { ...previous[key], ...patch },
    }));

  const run = async (member, work, failureTitle) => {
    const id = Number(member?.id);
    if (!Number.isInteger(id) || id <= 0 || busyRef.current) {
      return;
    }
    const key = memberKey(member);
    busyRef.current = true;
    setBusyMember(key);
    try {
      await work(id, key);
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
        async (id, key) => {
          const data = await sendInterest(id);
          if (data?.sent !== true) {
            throw new Error(
              'The interest was not confirmed. Please try again.',
            );
          }
          notifyMemberActed(id, true);
          if (alive.current) {
            setOverride(key, {
              interestStatus: String(data.status ?? '0'),
              interestId: data.id ?? null,
            });
          }
        },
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
                async (id, key) => {
                  if (!(await cancelInterest(state.interestId))) {
                    throw new Error('The cancellation was not confirmed.');
                  }
                  notifyMemberActed(id, false);
                  if (alive.current) {
                    setOverride(key, {
                      interestStatus: null,
                      interestId: null,
                    });
                  }
                },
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
      async (id, key) => {
        if (await removeShortlist(id)) {
          throw new Error('The removal was not confirmed.');
        }
        notifyMemberActed(id, false);
        if (alive.current) {
          setOverride(key, { shortlisted: false });
          onShortlistRemoved?.(member);
        }
      },
      'Unable to remove',
    );

  const toggleShortlist = member => {
    if (!stateFor(member).shortlisted) {
      run(
        member,
        async (id, key) => {
          const data = await addShortlist(id);
          if (data?.shortlisted !== true) {
            throw new Error(
              'The shortlist was not confirmed. Please try again.',
            );
          }
          notifyMemberActed(id, true);
          if (alive.current) {
            setOverride(key, { shortlisted: true });
          }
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

  // Drops this session's changes: call when the list reloads, as the API's
  // state is then the newer one.
  const reset = useCallback(() => setOverrides({}), []);

  return { stateFor, toggleInterest, toggleShortlist, busyMember, reset };
}
