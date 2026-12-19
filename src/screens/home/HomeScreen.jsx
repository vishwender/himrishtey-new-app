import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { SHORTLIST_ADDED_MESSAGE } from '../../components/home/memberActions';
import { useNavigation } from '@react-navigation/native';
import { Heart } from 'lucide-react-native';

import {
  addShortlist,
  getDiscoverProfiles,
  sendInterest,
} from '../../api/discoverApi';
import { cancelInterest, removeShortlist } from '../../api/memberApi';
import AppButton from '../../components/AppButton';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import UndoBar from '../../components/UndoBar';
import { TAP_ANIMATION_TIME } from '../../components/tapMotion';
import useReduceMotion from '../../hooks/useReduceMotion';
import CategoryTabs from '../../components/home/CategoryTabs';
import MemberCard from '../../components/home/MemberCard';
import { useAuth } from '../../context/AuthContext';
import { subscribeMemberActed } from '../../services/memberEvents';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, iconColor, spacing, typography } from '../../theme';
import {
  PAGE_SIZE,
  TABS,
  createInitialTabStates,
  createTabState,
  memberKey,
  mergeProfiles,
  nearbySubtitle,
  visibleProfiles,
} from './discoverFeed';

const LIST_TOP = spacing.md;
const CARD_GAP = spacing.lg;
// How long the Undo bar stays after an action.
const UNDO_MS = 6000;

// Discover tab: header, category tabs, and a feed of member cards (one per
// screen, snapping) for the selected category. Each category keeps its own
// list, paging cursor and loading/error state, loaded the first time it is
// opened. Sending an interest or shortlisting (here or on the member's
// profile, via memberEvents) removes the member from every category, as the
// feed only shows members you have not acted on. After an action an Undo
// bar shows for a few seconds at the top of the feed (over the next card's
// photo, clear of its buttons): Undo cancels the interest (while pending) or
// removes the shortlist, and puts the card back where it was. Tapping a
// card opens MemberProfile.
export default function HomeScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const [selectedTab, setSelectedTab] = useState(TABS[0].id);
  const [tabStates, setTabStates] = useState(createInitialTabStates);
  const [busyMember, setBusyMember] = useState(null);
  const reduceMotion = useReduceMotion();
  const [listHeight, setListHeight] = useState(0);
  // {message, revert: async () => void | null}: the last action, undoable.
  const [undo, setUndo] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);

  // Mirrors tabStates so async work reads the latest value.
  const tabStatesRef = useRef(tabStates);
  // One request at a time per tab; a version per tab drops stale results.
  const requestsRef = useRef({});
  const versionsRef = useRef({});
  // Members acted on in this session, hidden from later pages too.
  const hiddenRef = useRef(new Set());
  // Synchronous lock so a double tap cannot start two actions.
  const actionBusyRef = useRef(false);
  // Load more only after the user scrolls, not when a short list mounts.
  const userScrolledRef = useRef(false);

  const updateTab = useCallback((tabId, updater) => {
    const current = tabStatesRef.current;
    const next = {
      ...current,
      [tabId]: updater(current[tabId] || createTabState()),
    };
    tabStatesRef.current = next;
    setTabStates(next);
  }, []);

  const loadProfiles = useCallback(
    async (tabId, mode = 'initial') => {
      const current = tabStatesRef.current[tabId];
      const tab = TABS.find(item => item.id === tabId);
      if (!current || !tab || requestsRef.current[tabId]) {
        return;
      }
      const isMore = mode === 'more';
      if (isMore && (!current.loaded || !current.nextCursor)) {
        return;
      }
      if (mode === 'initial' && current.loaded) {
        return;
      }

      const version = (versionsRef.current[tabId] || 0) + 1;
      versionsRef.current[tabId] = version;
      requestsRef.current[tabId] = true;
      updateTab(tabId, previous => ({
        ...previous,
        loading: mode === 'initial',
        loadingMore: isMore,
        refreshing: mode === 'refresh',
        error: '',
        errorMode: null,
      }));

      try {
        const result = await getDiscoverProfiles({
          section: tab.section,
          perPage: PAGE_SIZE,
          cursor: isMore ? current.nextCursor : null,
        });
        if (versionsRef.current[tabId] !== version) {
          return;
        }
        const incoming = visibleProfiles(result.profiles, hiddenRef.current);
        updateTab(tabId, previous => ({
          ...previous,
          profiles: mergeProfiles(isMore ? previous.profiles : [], incoming),
          nextCursor: result.nextCursor,
          loaded: true,
          loading: false,
          loadingMore: false,
          refreshing: false,
        }));
      } catch (error) {
        if (versionsRef.current[tabId] !== version) {
          return;
        }
        updateTab(tabId, previous => ({
          ...previous,
          loading: false,
          loadingMore: false,
          refreshing: false,
          error: error?.message || 'Unable to load profiles.',
          errorMode: mode,
        }));
      } finally {
        requestsRef.current[tabId] = false;
      }
    },
    [updateTab],
  );

  useEffect(() => {
    userScrolledRef.current = false;
    loadProfiles(selectedTab);
  }, [selectedTab, loadProfiles]);

  const loadMore = useCallback(() => {
    const current = tabStatesRef.current[selectedTab];
    if (!userScrolledRef.current || current?.error) {
      return;
    }
    userScrolledRef.current = false;
    loadProfiles(selectedTab, 'more');
  }, [selectedTab, loadProfiles]);

  const refresh = useCallback(() => {
    userScrolledRef.current = false;
    loadProfiles(selectedTab, 'refresh');
  }, [selectedTab, loadProfiles]);

  // Removes a member from every category's list. Returns where they were
  // ({tabId: {index, member}}), for restoreMember.
  const hideMember = useCallback(key => {
    hiddenRef.current.add(key);
    const removed = {};
    const next = { ...tabStatesRef.current };
    TABS.forEach(tab => {
      const list = next[tab.id].profiles;
      const index = list.findIndex(item => memberKey(item) === key);
      if (index >= 0) {
        removed[tab.id] = { index, member: list[index] };
      }
      next[tab.id] = {
        ...next[tab.id],
        profiles: list.filter(item => memberKey(item) !== key),
      };
    });
    tabStatesRef.current = next;
    setTabStates(next);
    return removed;
  }, []);

  // Puts a member hidden by hideMember back where they were.
  const restoreMember = useCallback((key, removed) => {
    hiddenRef.current.delete(key);
    const next = { ...tabStatesRef.current };
    Object.entries(removed).forEach(([tabId, { index, member }]) => {
      const list = next[tabId]?.profiles || [];
      if (list.some(item => memberKey(item) === key)) {
        return;
      }
      const profiles = [...list];
      profiles.splice(Math.min(index, profiles.length), 0, member);
      next[tabId] = { ...next[tabId], profiles };
    });
    tabStatesRef.current = next;
    setTabStates(next);
  }, []);

  // The Undo bar goes after a while, but not while undoing.
  useEffect(() => {
    if (!undo || undoBusy) {
      return undefined;
    }
    const timer = setTimeout(
      () => setUndo(current => (current === undo ? null : current)),
      UNDO_MS,
    );
    return () => clearTimeout(timer);
  }, [undo, undoBusy]);

  // The profile view reports shortlists and interests made there.
  useEffect(
    () =>
      subscribeMemberActed(({ memberId, acted }) => {
        if (acted) {
          hideMember(memberId);
        } else {
          hiddenRef.current.delete(memberId);
        }
      }),
    [hideMember],
  );

  // Each tab's feed, for the member profile's Next button.
  useEffect(() => {
    const removers = TABS.map(item =>
      registerProfileList(`discover:${item.id}`, {
        ids: () => profileIds(tabStatesRef.current[item.id]?.profiles),
        hasMore: () => {
          const current = tabStatesRef.current[item.id];
          return Boolean(current?.loaded && current.nextCursor);
        },
        loadMore: () => loadProfiles(item.id, 'more'),
      }),
    );
    return () => removers.forEach(remove => remove());
  }, [loadProfiles]);

  const openMember = member => {
    if (member?.profile_id) {
      navigation.navigate('MemberProfile', {
        profileId: member.profile_id,
        listKey: `discover:${selectedTab}`,
      });
    }
  };

  // Runs an action on a member (one at a time), then hides them and offers
  // Undo. `action(id)` returns the function that reverts it, or null. The
  // card stays until its button's tap animation has played (TAP_ANIMATION_TIME
  // from the tap), unless Remove animations is on.
  const runAction = useCallback(
    async (member, action, failureTitle, message) => {
      const id = Number(member?.id);
      if (!Number.isInteger(id) || id <= 0 || actionBusyRef.current) {
        return;
      }
      const key = String(id);
      actionBusyRef.current = true;
      setBusyMember(key);
      const tappedAt = Date.now();
      try {
        const revert = await action(id);
        const left = reduceMotion ? 0 : TAP_ANIMATION_TIME - (Date.now() - tappedAt);
        if (left > 0) {
          await new Promise(resolve => setTimeout(resolve, left));
        }
        const removed = hideMember(key);
        setUndo({
          message,
          revert: revert
            ? async () => {
                await revert();
                restoreMember(key, removed);
              }
            : null,
        });
      } catch (error) {
        Alert.alert(failureTitle, error?.message || 'Please try again.');
      } finally {
        actionBusyRef.current = false;
        setBusyMember(null);
      }
    },
    [hideMember, restoreMember, reduceMotion],
  );

  const handleInterest = member =>
    runAction(
      member,
      async id => {
        const data = await sendInterest(id);
        if (data?.sent !== true) {
          throw new Error('The interest was not confirmed. Please try again.');
        }
        // Only a pending interest can be withdrawn.
        if (!data.id || String(data.status ?? '0') !== '0') {
          return null;
        }
        return async () => {
          if (!(await cancelInterest(data.id))) {
            throw new Error('The cancellation was not confirmed.');
          }
        };
      },
      'Unable to send interest',
      'Interest sent',
    );

  const handleShortlist = member =>
    runAction(
      member,
      async id => {
        const data = await addShortlist(id);
        if (data?.shortlisted !== true) {
          throw new Error('The shortlist was not confirmed. Please try again.');
        }
        return async () => {
          if (await removeShortlist(id)) {
            throw new Error('The removal was not confirmed.');
          }
        };
      },
      'Unable to shortlist',
      SHORTLIST_ADDED_MESSAGE,
    );

  const pressUndo = async () => {
    const current = undo;
    if (!current?.revert || actionBusyRef.current) {
      return;
    }
    actionBusyRef.current = true;
    setUndoBusy(true);
    try {
      await current.revert();
    } catch (error) {
      Alert.alert('Unable to undo', error?.message || 'Please try again.');
    } finally {
      actionBusyRef.current = false;
      setUndoBusy(false);
      setUndo(latest => (latest === current ? null : latest));
    }
  };

  const tab = TABS.find(item => item.id === selectedTab) || TABS[0];
  const state = tabStates[selectedTab] || createTabState();
  const profiles = state.profiles;
  const cardHeight = listHeight ? listHeight - LIST_TOP - CARD_GAP : null;

  const renderEmpty = () => {
    if (state.loading || (!state.loaded && !state.error)) {
      return (
        <View style={styles.empty}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Finding profiles...</Text>
        </View>
      );
    }
    return (
      <View style={styles.empty}>
        <Heart size={44} color={iconColor(Heart)} />
        <Text style={styles.emptyTitle}>
          {state.error ? 'Unable to load profiles' : 'No profiles found'}
        </Text>
        <Text style={styles.muted}>
          {state.error || 'There are no profiles in this category right now.'}
        </Text>
        {state.error ? (
          <AppButton
            title="Retry"
            onPress={() => loadProfiles(selectedTab, 'refresh')}
            style={styles.emptyButton}
          />
        ) : state.nextCursor ? (
          // Every profile on this page was filtered out; more may follow.
          <AppButton
            title="Load more profiles"
            onPress={() => loadProfiles(selectedTab, 'more')}
            style={styles.emptyButton}
          />
        ) : null}
      </View>
    );
  };

  const renderFooter = () => {
    if (state.loadingMore) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.muted}>Loading more profiles...</Text>
        </View>
      );
    }
    if (state.error) {
      return (
        <Pressable
          style={styles.footer}
          accessibilityRole="button"
          onPress={() =>
            loadProfiles(
              selectedTab,
              state.errorMode === 'more' ? 'more' : 'refresh',
            )
          }
        >
          <Text style={styles.retry}>
            Unable to load profiles. Tap to retry
          </Text>
        </Pressable>
      );
    }
    if (state.loaded && !state.nextCursor) {
      return (
        <View style={styles.footer}>
          <Text style={styles.muted}>
            You've viewed all available profiles.
          </Text>
        </View>
      );
    }
    return null;
  };

  return (
    // No top edge: the header's banner runs up behind the status bar.
    <Screen
      style={styles.screen}
      edges={['left', 'right']}
      header={<AppHeader variant="banner" />}
    >
      <CategoryTabs
        tabs={TABS}
        selected={selectedTab}
        onSelect={setSelectedTab}
      />
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <View style={styles.accent} />
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {tab.title}
          </Text>
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {tab.id === 'nearby' ? nearbySubtitle(user) : tab.subtitle}
        </Text>
      </View>
      {/* The feed and, over its top, the Undo bar (clear of the buttons). */}
      <View style={styles.feed}>
        <FlatList
          key={selectedTab}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          onLayout={event => setListHeight(event.nativeEvent.layout.height)}
          data={profiles}
          keyExtractor={(item, index) => memberKey(item) || String(index)}
          renderItem={({ item }) => (
            <MemberCard
              member={item}
              tabId={selectedTab}
              height={cardHeight}
              busy={busyMember !== null}
              onViewProfile={() => openMember(item)}
              onInterest={() => handleInterest(item)}
              onShortlist={() => handleShortlist(item)}
            />
          )}
          snapToInterval={cardHeight ? cardHeight + CARD_GAP : undefined}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          ListFooterComponent={
            profiles.length === 0 ? renderEmpty : renderFooter
          }
          onScrollBeginDrag={() => {
            userScrolledRef.current = true;
          }}
          onMomentumScrollBegin={() => {
            userScrolledRef.current = true;
          }}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={state.refreshing}
              onRefresh={refresh}
              colors={[colors.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={5}
        />
        {undo ? (
          <UndoBar
            message={undo.message}
            onUndo={undo.revert ? pressUndo : undefined}
            busy={undoBusy}
            style={styles.undo}
          />
        ) : null}
      </View>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  // The tab's heading: a crimson accent, the title and how the list is made.
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  accent: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  sectionTitle: { ...typography.heading, color: colors.heading, flexShrink: 1 },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    // Lines up with the title, past the accent and its gap.
    marginLeft: 4 + spacing.sm,
  },
  list: { flex: 1 },
  listContent: {
    paddingTop: LIST_TOP,
    paddingHorizontal: spacing.md,
    flexGrow: 1,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    ...typography.heading,
    color: colors.heading,
    textAlign: 'center',
  },
  emptyButton: { marginTop: spacing.md, alignSelf: 'stretch' },
  muted: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  retry: { ...typography.label, color: colors.primary },
  feed: { flex: 1 },
  // Over the top of the card (its photo), never over its buttons.
  undo: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    top: spacing.sm,
  },
});
