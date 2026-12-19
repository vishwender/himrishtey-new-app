import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Send, X } from 'lucide-react-native';

import {
  acceptInterest,
  getReceivedInterests,
  getSentInterests,
  rejectInterest,
} from '../../api/activityApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import ActivityProfileCard from '../../components/activity/ActivityProfileCard';
import ScrollReveal, {
  ScrollRevealContext,
  useScrollRevealHost,
} from '../../components/profile/ScrollReveal';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { useRelationActions } from '../../query/relations';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, radius, spacing, typography } from '../../theme';
import {
  INTEREST_TABS,
  interestDate,
  interestDescription,
  interestsWithStatus,
  statusLabel,
} from './activityFeed';

// Received interests' paper plane points down (the Activities tile's too).
const RECEIVED_TURN = '180deg';

const ACTIONS = {
  accept: { title: 'Accept interest', verb: 'accept', style: 'default' },
  reject: { title: 'Reject interest', verb: 'reject', style: 'destructive' },
  cancel: { title: 'Cancel interest', verb: 'cancel', style: 'destructive' },
};

// Interests Sent or Received (route.params.direction), with Pending,
// Accepted and Rejected tabs over the whole list. Pending received
// interests can be accepted or rejected; pending sent ones cancelled
// (which tells the Discover feed). Each action is confirmed first. The
// list is cached (TanStack Query) with the Activities tab's counts, and
// refetched whenever the screen is shown again.
export default function InterestsScreen({ route }) {
  const direction = route?.params?.direction === 'sent' ? 'sent' : 'received';
  const navigation = useNavigation();
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const queryClient = useQueryClient();
  const actions = useRelationActions();
  const queryKey = queryKeys.interests(memberId, direction);
  const [status, setStatus] = useState('0');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const busy = useRef(false);

  // The whole list, cached and shared with the Activities tab's counts:
  // showing the screen again shows it at once and refetches it, and a
  // change made here updates both. A failed refetch keeps the list.
  const query = useQuery({
    queryKey,
    queryFn: direction === 'sent' ? getSentInterests : getReceivedInterests,
    enabled: memberId != null,
  });
  const interests = useMemo(() => query.data || [], [query.data]);
  const error = query.isError
    ? query.error?.message || 'Unable to load interests.'
    : '';

  const refetchRef = useRef(query.refetch);
  refetchRef.current = query.refetch;
  useRefetchOnFocus(useCallback(() => refetchRef.current(), []));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  // Changes one cached interest list (here, and the Activities counts).
  const updateInterests = change =>
    queryClient.setQueryData(queryKey, list => (list ? change(list) : list));

  const shown = useMemo(
    () => interestsWithStatus(interests, status),
    [interests, status],
  );

  // The open tab's list, for the member profile's Next button (the whole
  // list is loaded at once, so there is never more to load).
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const listKey = `interests:${direction}`;
  // The cards rise into view as the list scrolls (ScrollReveal), as on the
  // member profile; each tab's cards the first time that tab shows them.
  const reveal = useScrollRevealHost();
  useEffect(
    () =>
      registerProfileList(listKey, {
        ids: () => profileIds(shownRef.current.map(item => item.member)),
        hasMore: () => false,
        loadMore: async () => {},
      }),
    [listKey],
  );

  const run = async (item, action) => {
    if (action === 'cancel') {
      await actions.cancelInterest({
        otherId: item.member?.id ?? item.profile_id,
        interestId: item.id,
      });
      updateInterests(list => list.filter(entry => entry.id !== item.id));
      return;
    }
    const result = await (action === 'accept'
      ? acceptInterest
      : rejectInterest)(item.id);
    const next = String(result?.status ?? '');
    if (next !== (action === 'accept' ? '1' : '2')) {
      throw new Error('The change was not confirmed.');
    }
    updateInterests(list =>
      list.map(entry =>
        entry.id === item.id ? { ...entry, status: next } : entry,
      ),
    );
  };

  const confirm = (item, action) => {
    if (busy.current) {
      return;
    }
    const { title, verb, style } = ACTIONS[action];
    Alert.alert(title, `Are you sure you want to ${verb} this interest?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes',
        style,
        onPress: async () => {
          if (busy.current) {
            return;
          }
          busy.current = true;
          setBusyId(item.id);
          try {
            await run(item, action);
          } catch (err) {
            Alert.alert('Action failed', err?.message || 'Please try again.');
          } finally {
            busy.current = false;
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }) => {
    const itemStatus = String(item.status);
    const pending = itemStatus === '0';
    const itemBusy = busyId === item.id;
    // A pending interest is the paper plane: received ones turned to point
    // down, as on the Interests Received tile.
    const Icon = itemStatus === '1' ? Check : itemStatus === '2' ? X : Send;
    const iconTurn =
      pending && direction === 'received' ? RECEIVED_TURN : undefined;
    return (
      <ScrollReveal revealKey={`${status}:${item.id}`}>
      <ActivityProfileCard
        member={item.member}
        icon={Icon}
        iconTurn={iconTurn}
        description={interestDescription(item, direction)}
        onOpenProfile={profileId =>
          navigation.navigate('MemberProfile', { profileId, listKey })
        }
      >
        <View style={styles.statusRow}>
          <Text style={styles.status}>{statusLabel(item.status)}</Text>
          <Text style={styles.muted}>{interestDate(item)}</Text>
        </View>
        {pending && direction === 'received' ? (
          <View style={styles.actions}>
            <AppButton
              title="Accept"
              size="small"
              onPress={() => confirm(item, 'accept')}
              disabled={busyId !== null}
              loading={itemBusy}
              style={styles.action}
            />
            <AppButton
              title="Reject"
              variant="secondary"
              size="small"
              onPress={() => confirm(item, 'reject')}
              disabled={busyId !== null}
              style={styles.action}
            />
          </View>
        ) : null}
        {pending && direction === 'sent' ? (
          <AppButton
            title="Cancel interest"
            variant="secondary"
            size="small"
            onPress={() => confirm(item, 'cancel')}
            disabled={busyId !== null}
            loading={itemBusy}
          />
        ) : null}
      </ActivityProfileCard>
      </ScrollReveal>
    );
  };

  const tabTitle = INTEREST_TABS.find(
    tab => tab.key === status,
  )?.title.toLowerCase();

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          {direction === 'sent' ? 'Interests Sent' : 'Interests Received'}
        </Text>
        <Text style={styles.muted}>Manage your connections and requests.</Text>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {INTEREST_TABS.map(tab => {
          const active = tab.key === status;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setStatus(tab.key)}
              style={[styles.tab, active && styles.tabActive]}
              accessibilityRole="tab"
              accessibilityLabel={tab.title}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {`${tab.title} (${
                  interestsWithStatus(interests, tab.key).length
                })`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {/* The spinner only until the first load: refetches keep the list
          (and its scroll position) on screen. */}
      {query.isPending && query.isFetching ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Loading interests...</Text>
        </View>
      ) : (
        <ScrollRevealContext.Provider value={reveal.value}>
        <FlatList
          ref={reveal.scrollRef}
          onScroll={event =>
            reveal.onScroll(event.nativeEvent.contentOffset.y)
          }
          scrollEventThrottle={16}
          onLayout={event =>
            reveal.onViewport(event.nativeEvent.layout.height)
          }
          data={shown}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            error ? (
              <View style={styles.errorBox}>
                <Text style={styles.error}>{error}</Text>
                <Pressable onPress={refresh} accessibilityRole="button">
                  <Text style={styles.retry}>Retry</Text>
                </Pressable>
              </View>
            ) : null
          }
          ListEmptyComponent={
            !error ? (
              <View style={styles.center}>
                <Text
                  style={styles.emptyTitle}
                >{`No ${tabTitle} interests`}</Text>
                <Text style={styles.muted}>
                  Your interests will appear here.
                </Text>
              </View>
            ) : null
          }
        />
        </ScrollRevealContext.Provider>
      )}
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { ...typography.title, color: colors.heading },
  tabs: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { ...typography.caption, color: colors.textSecondary },
  tabTextActive: { color: colors.onPrimary },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  status: { ...typography.label, color: colors.primary },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  center: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  emptyTitle: { ...typography.heading, color: colors.heading },
  muted: { ...typography.caption, color: colors.textSecondary },
  errorBox: { marginBottom: spacing.md },
  error: { ...typography.body, color: colors.error },
  retry: {
    ...typography.label,
    color: colors.primary,
    paddingVertical: spacing.sm,
  },
});
