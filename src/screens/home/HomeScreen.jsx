import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  PixelRatio,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DuotoneIcon from '../../components/DuotoneIcon';
import {
  SHORTLIST_ADDED_MESSAGE,
  memberActionState,
} from '../../components/home/memberActions';
import { useNavigation } from '@react-navigation/native';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getDiscoverProfiles } from '../../api/discoverApi';
import AppButton from '../../components/AppButton';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import UndoBar from '../../components/UndoBar';
import { TAP_ANIMATION_TIME } from '../../components/tapMotion';
import { useFollowScroll } from '../../hooks/useHideOnScroll';
import useReduceMotion from '../../hooks/useReduceMotion';
import CategoryTabs from '../../components/home/CategoryTabs';
import MemberCard from '../../components/home/MemberCard';
import {
  TAB_BAR_HEIGHT,
  tabBarStyle,
} from '../../components/navigation/tabBarStyle';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../query/keys';
import {
  useRelationActions,
  useRelationOverrides,
} from '../../query/relations';
import { smoothPaging } from '../../services/pagingGlide';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, spacing, typography } from '../../theme';
import {
  PAGE_SIZE,
  TABS,
  memberKey,
  mergeProfiles,
  nearbySubtitle,
  visibleProfiles,
} from './discoverFeed';

// The space below each card. The space above is the list's margin, not part of
// what scrolls, so nothing of the previous card (nor its shadow) shows there.
const CARD_GAP = spacing.sm;
// The space between the heading's line (or, once it has hidden, the category
// tabs) and the card.
const LIST_TOP = spacing.sm + 2;
// Past the screen's edge, so the hidden tab bar's shadow does not show.
const TAB_BAR_SHADOW = spacing.lg;
// How long the Undo bar stays after an action.
const UNDO_MS = 6000;

// Discover tab: header, category tabs, and a feed of member cards (one per
// screen, snapping) for the selected category. Each category keeps its own
// list, paging cursor and loading/error state, loaded the first time it is
// opened. Sending an interest or shortlisting (here, on the member's
// profile or on any other card: the relation mutations, query/relations.js)
// removes the member from every category, as the feed only shows members
// you have not acted on. After an action an Undo
// bar shows for a few seconds at the top of the feed (over the next card's
// photo, clear of its buttons): Undo cancels the interest (while pending) or
// removes the shortlist, and puts the card back where it was. Tapping a
// card opens MemberProfile. The category's heading slides away while
// scrolling down, the card's photo rising into its place, and comes back on
// scrolling up, following the finger (useFollowScroll). The bottom tab bar slides away and back with
// it, the card's details and buttons moving down into its place. Both stay
// with one card or none, when there may be nothing to scroll to bring the tab
// bar back.
export default function HomeScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const [selectedTab, setSelectedTab] = useState(TABS[0].id);
  const [busyMember, setBusyMember] = useState(null);
  const reduceMotion = useReduceMotion();
  const [listHeight, setListHeight] = useState(0);
  const listRef = useRef(null);
  const { bottom: bottomInset } = useSafeAreaInsets();
  // {message, revert: async () => void | null}: the last action, undoable.
  const [undo, setUndo] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Cards kept on screen while their button's tap animation plays, though
  // their member has just been acted on. Members acted on are left out of
  // every tab by their relations (query/relations.js), while the lists in
  // the cache stay as the API sent them, so Undo, or a change on the
  // member's profile, puts a card back in place.
  const [holding, setHolding] = useState(() => new Set());
  const overrideFor = useRelationOverrides();
  const actions = useRelationActions();
  // Tabs opened so far: each loads the first time it is opened.
  const [opened, setOpened] = useState(() => new Set([TABS[0].id]));
  const memberId = user?.id ?? null;
  const queryClient = useQueryClient();

  // Synchronous lock so a double tap cannot start two actions.
  const actionBusyRef = useRef(false);
  // Load more only after the user scrolls, not when a short list mounts.
  const userScrolledRef = useRef(false);

  // One cached list per tab, page by page.
  const feeds = {
    matches: useDiscoverFeed(memberId, 'matches', opened.has('matches')),
    recent: useDiscoverFeed(memberId, 'recent', opened.has('recent')),
    verified: useDiscoverFeed(memberId, 'verified', opened.has('verified')),
    nearby: useDiscoverFeed(memberId, 'nearby', opened.has('nearby')),
  };
  const visibleFor = tabId =>
    visibleProfiles(
      mergeProfiles(
        [],
        (feeds[tabId].data?.pages || []).flatMap(page => page.profiles),
      ),
      member => memberActionState(member, overrideFor(member)),
      holding,
    );

  const profiles = visibleFor(selectedTab);
  // One scroll step: a card and the gap below it, exactly the list's height in
  // whole pixels, so the list can page (pagingEnabled). Paging glides to the
  // next card and slows down into place (smoothPaging); on Android
  // snapToInterval speeds up to the card and stops dead.
  const cardStep = PixelRatio.roundToNearestPixel(listHeight);
  const heading = useFollowScroll({
    step: cardStep,
    enabled: profiles.length > 1,
  });
  const { progress } = heading;
  // The tab bar slides away with the heading, on this tab only.
  useLayoutEffect(() => {
    const barStyle = tabBarStyle(bottomInset);
    const translateY = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, barStyle.height + TAB_BAR_SHADOW],
    });
    navigation.setOptions({
      tabBarStyle: [barStyle, { transform: [{ translateY }] }],
    });
  }, [navigation, progress, bottomInset]);

  const selectTab = tabId => {
    userScrolledRef.current = false;
    if (tabId !== selectedTab) {
      // The other tab's list starts from its top.
      heading.reset();
    }
    setSelectedTab(tabId);
    setOpened(previous =>
      previous.has(tabId) ? previous : new Set(previous).add(tabId),
    );
  };

  const feed = feeds[selectedTab];
  const loadMore = () => {
    if (!userScrolledRef.current || feed.isError) {
      return;
    }
    userScrolledRef.current = false;
    if (feed.hasNextPage && !feed.isFetching) {
      feed.fetchNextPage();
    }
  };

  // Pull to refresh starts the tab again from its first page.
  const refresh = async () => {
    userScrolledRef.current = false;
    setRefreshing(true);
    try {
      queryClient.setQueryData(
        queryKeys.discover(memberId, selectedTab),
        data =>
          data
            ? {
                pages: data.pages.slice(0, 1),
                pageParams: data.pageParams.slice(0, 1),
              }
            : data,
      );
      await feed.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  // Retry repeats whichever load failed: the next page, or the list.
  const retry = () =>
    feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch();

  const holdMember = key => setHolding(previous => new Set(previous).add(key));
  const releaseMember = key =>
    setHolding(previous => {
      const next = new Set(previous);
      next.delete(key);
      return next;
    });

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

  // Each tab's feed, for the member profile's Next button.
  const feedsRef = useRef({ feeds, visibleFor });
  feedsRef.current = { feeds, visibleFor };
  useEffect(() => {
    const removers = TABS.map(item =>
      registerProfileList(`discover:${item.id}`, {
        ids: () => profileIds(feedsRef.current.visibleFor(item.id)),
        hasMore: () => Boolean(feedsRef.current.feeds[item.id].hasNextPage),
        loadMore: () => {
          const current = feedsRef.current.feeds[item.id];
          return current.isFetching
            ? Promise.resolve()
            : current.fetchNextPage();
        },
      }),
    );
    return () => removers.forEach(remove => remove());
  }, []);

  const openMember = member => {
    if (member?.profile_id) {
      navigation.navigate('MemberProfile', {
        profileId: member.profile_id,
        listKey: `discover:${selectedTab}`,
      });
    }
  };

  // Runs an action on a member (one at a time) through the relation
  // mutations, which leave the member out of every tab, and offers Undo.
  // `action(id)` returns the function that reverts it, or null. The card is
  // held until its button's tap animation has played (TAP_ANIMATION_TIME
  // from the tap), unless Remove animations is on.
  const runAction = async (member, action, failureTitle, message) => {
    const id = Number(member?.id);
    if (!Number.isInteger(id) || id <= 0 || actionBusyRef.current) {
      return;
    }
    const key = String(id);
    actionBusyRef.current = true;
    setBusyMember(key);
    const tappedAt = Date.now();
    holdMember(key);
    try {
      const revert = await action(id);
      const left = reduceMotion
        ? 0
        : TAP_ANIMATION_TIME - (Date.now() - tappedAt);
      if (left > 0) {
        await new Promise(resolve => setTimeout(resolve, left));
      }
      setUndo({ message, revert });
    } catch (error) {
      Alert.alert(failureTitle, error?.message || 'Please try again.');
    } finally {
      releaseMember(key);
      actionBusyRef.current = false;
      setBusyMember(null);
    }
  };

  const handleInterest = member =>
    runAction(
      member,
      async id => {
        const data = await actions.sendInterest(id);
        // Only a pending interest can be withdrawn.
        if (!data.id || String(data.status ?? '0') !== '0') {
          return null;
        }
        return () =>
          actions.cancelInterest({ otherId: id, interestId: data.id });
      },
      'Unable to send interest',
      'Interest sent',
    );

  const handleShortlist = member =>
    runAction(
      member,
      async id => {
        await actions.addShortlist(id);
        return () => actions.removeShortlist(id);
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
  const loadError = feed.isError
    ? feed.error?.message || 'Unable to load profiles.'
    : '';
  const cardHeight = cardStep ? cardStep - CARD_GAP : null;
  // While the heading and the tab bar show, each card's top edge is lowered and
  // its bottom edge raised to leave room for them, moving with them; the cards
  // themselves never change size or place.
  const headingSpace = PixelRatio.roundToNearestPixel(
    Math.max(0, heading.height - LIST_TOP),
  );
  const inset = useMemo(
    () => ({ progress, space: headingSpace, bottom: TAB_BAR_HEIGHT }),
    [progress, headingSpace],
  );
  const undoShift = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [headingSpace, 0],
      }),
    [progress, headingSpace],
  );
  // The same functions on every render, so cards are drawn again only when
  // something of their own changes (FeedCard), not on each page load.
  const handlers = useRef(null);
  handlers.current = { openMember, handleInterest, handleShortlist };
  const cardActions = useRef({
    onView: item => handlers.current.openMember(item),
    onInterest: item => handlers.current.handleInterest(item),
    onShortlist: item => handlers.current.handleShortlist(item),
  }).current;

  const renderEmpty = () => {
    if (feed.isPending && !feed.isError) {
      return (
        <View style={[styles.empty, { marginTop: headingSpace }]}>
          <TopiLoader message="Finding your matches..." />
        </View>
      );
    }
    return (
      <View style={[styles.empty, { marginTop: headingSpace }]}>
        <DuotoneIcon icon={Heart} size={44} />
        <Text style={styles.emptyTitle}>
          {loadError ? 'Unable to load profiles' : 'No profiles found'}
        </Text>
        <Text style={styles.muted}>
          {loadError || 'There are no profiles in this category right now.'}
        </Text>
        {loadError ? (
          <AppButton title="Retry" onPress={retry} style={styles.emptyButton} />
        ) : feed.hasNextPage ? (
          // Every profile loaded was filtered out; more may follow.
          <AppButton
            title="Load More Profiles"
            onPress={() => feed.fetchNextPage()}
            loading={feed.isFetchingNextPage}
            style={styles.emptyButton}
          />
        ) : null}
      </View>
    );
  };

  const renderFooter = () => {
    if (feed.isFetchingNextPage) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.muted}>Loading more profiles...</Text>
        </View>
      );
    }
    if (loadError) {
      return (
        <Pressable
          style={styles.footer}
          accessibilityRole="button"
          onPress={retry}
        >
          <Text style={styles.retry}>
            Unable to load profiles. Tap to retry
          </Text>
        </Pressable>
      );
    }
    if (feed.data && !feed.hasNextPage) {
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
      <View style={styles.tabs}>
        <CategoryTabs tabs={TABS} selected={selectedTab} onSelect={selectTab} />
      </View>
      {/* The feed and, over its top, the heading and the Undo bar (clear of
          the buttons). */}
      <View style={[styles.feed, { marginBottom: bottomInset }]}>
        <Animated.FlatList
          key={selectedTab}
          ref={listRef}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          onLayout={event => {
            setListHeight(event.nativeEvent.layout.height);
            // Each tab has a list of its own.
            smoothPaging(listRef.current);
          }}
          data={profiles}
          keyExtractor={(item, index) => memberKey(item) || String(index)}
          renderItem={({ item }) => (
            <FeedCard
              member={item}
              tabId={selectedTab}
              step={cardStep}
              height={cardHeight}
              inset={inset}
              busy={busyMember !== null}
              actions={cardActions}
            />
          )}
          pagingEnabled
          ListFooterComponent={
            profiles.length === 0 ? renderEmpty : renderFooter
          }
          onScroll={heading.onScroll}
          scrollEventThrottle={1}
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
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[colors.primary]}
              progressViewOffset={headingSpace}
            />
          }
          showsVerticalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={5}
        />
        <Animated.View
          testID="discover-heading"
          style={[
            styles.heading,
            { transform: [{ translateY: heading.translateY }] },
          ]}
          onLayout={heading.onLayout}
          pointerEvents="none"
        >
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
          <View style={styles.titleLine} />
        </Animated.View>
        {undo ? (
          <Animated.View
            style={[styles.undo, { transform: [{ translateY: undoShift }] }]}
            pointerEvents="box-none"
          >
            <UndoBar
              message={undo.message}
              onUndo={undo.revert ? pressUndo : undefined}
              busy={undoBusy}
            />
          </Animated.View>
        ) : null}
      </View>
    </Screen>
  );
}

// One card in its slot, one scroll step tall whatever margin the card has.
const FeedCard = memo(function FeedCard({
  member,
  tabId,
  step,
  height,
  inset,
  busy,
  actions,
}) {
  return (
    <View style={step ? { height: step } : null}>
      <MemberCard
        member={member}
        tabId={tabId}
        height={height}
        inset={inset}
        busy={busy}
        onViewProfile={() => actions.onView(member)}
        onInterest={() => actions.onInterest(member)}
        onShortlist={() => actions.onShortlist(member)}
      />
    </View>
  );
});

// One tab's feed (discover/profiles, or search/nearby for Near Me), cached
// page by page. Loads once `enabled` (the tab has been opened). Not
// refetched when the app returns to the foreground, so the feed never
// changes under the member while they read it: pull to refresh does that.
function useDiscoverFeed(memberId, tabId, enabled) {
  const section = TABS.find(item => item.id === tabId)?.section;
  return useInfiniteQuery({
    queryKey: queryKeys.discover(memberId, tabId),
    queryFn: ({ pageParam }) =>
      getDiscoverProfiles({ section, perPage: PAGE_SIZE, cursor: pageParam }),
    initialPageParam: null,
    getNextPageParam: last => last.nextCursor || undefined,
    enabled: enabled && memberId != null && Boolean(section),
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  // The tab's heading: a crimson accent, the title and how the list is made.
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.xs,
  },
  // Between the title and the cards, as wide as a card.
  titleLine: {
    height: StyleSheet.hairlineWidth,
    marginTop: spacing.sm + 2,
    marginHorizontal: spacing.md,
    backgroundColor: colors.divider,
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
  list: { flex: 1, marginTop: LIST_TOP },
  listContent: {
    paddingHorizontal: spacing.md,
    flexGrow: 1,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xxl * 2,
    // Clear of the tab bar.
    paddingBottom: TAB_BAR_HEIGHT + spacing.lg,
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
    paddingTop: spacing.xl,
    // Clear of the tab bar.
    paddingBottom: TAB_BAR_HEIGHT + spacing.xl,
  },
  retry: { ...typography.label, color: colors.primary },
  // Cuts off the heading as it slides up behind the tabs, which stay above it
  // with their shadow.
  feed: { flex: 1, overflow: 'hidden' },
  tabs: { zIndex: 1 },
  // Over the space the cards leave for it; solid, as they pass behind it. Once
  // slid away it is cut off, so screen readers skip it too.
  heading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: LIST_TOP,
    backgroundColor: colors.background,
  },
  // Over the top of the card (its photo), never over its buttons.
  undo: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    top: LIST_TOP + spacing.sm,
  },
});
