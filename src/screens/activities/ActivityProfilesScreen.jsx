import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Eye, Heart, LockOpen } from 'lucide-react-native';

import { getDiscoverProfiles } from '../../api/discoverApi';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import ActivityProfileCard from '../../components/activity/ActivityProfileCard';
import ScrollReveal, {
  ScrollRevealContext,
  useScrollRevealHost,
} from '../../components/profile/ScrollReveal';
import MemberActionButtons from '../../components/home/MemberActionButtons';
import { useAuth } from '../../context/AuthContext';
import useMemberActions from '../../hooks/useMemberActions';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, spacing, typography } from '../../theme';
import { memberKey, mergeProfiles } from '../home/discoverFeed';
import { SECTIONS } from './activityFeed';

const LOAD_ERROR = 'Unable to load profiles.';

const ICONS = {
  viewed_you: Eye,
  contacts_viewed: LockOpen,
  liked_profiles: Heart,
  liked_you: Heart,
  shortlisted: Bookmark,
};
// Everyone in these lists is liked or shortlisted: their icon is solid.
const FILLED = new Set(['liked_profiles', 'liked_you', 'shortlisted']);

// One of the Activities profile lists (route.params.section:
// viewed_you, contacts_viewed, liked_you, liked_profiles or shortlisted), from
// discover/profiles, cached (TanStack Query, useInfiniteQuery). Showing it
// again refetches every page loaded, keeping the list on screen meanwhile;
// "Load more" fetches the next page; pull to refresh starts again from the
// first.
// Each card has Send Interest / Cancel Interest and Shortlist / Shortlisted
// (useMemberActions: the API's interest_status, interest_id and
// is_shortlisted, with the session's cached relations over them); in the Shortlisted list the second button is Remove,
// which asks first and drops the card.
export default function ActivityProfilesScreen({ route }) {
  const section = route?.params?.section;
  const info = SECTIONS[section] || {
    title: 'Profiles',
    description: '',
    empty: 'No profiles found.',
  };
  const navigation = useNavigation();
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const queryClient = useQueryClient();
  const queryKey = queryKeys.activityProfiles(memberId, section);
  const [refreshing, setRefreshing] = useState(false);
  const isShortlist = section === 'shortlisted';
  // The cards rise into view as the list scrolls (ScrollReveal), as on the
  // member profile.
  const reveal = useScrollRevealHost();

  // The list, page by page (cursor paging), cached: coming back shows it at
  // once, and refetching reloads every page loaded, swapping them in
  // together. A failed refetch keeps the list.
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) =>
      getDiscoverProfiles({ section, cursor: pageParam }),
    initialPageParam: null,
    getNextPageParam: last => last.nextCursor || undefined,
    enabled: memberId != null && Boolean(section),
  });
  const profiles = useMemo(
    () =>
      mergeProfiles(
        [],
        (query.data?.pages || []).flatMap(page => page.profiles),
      ),
    [query.data],
  );

  const { stateFor, toggleInterest, toggleShortlist, busyMember } =
    useMemberActions({
      confirmRemove: isShortlist,
      // A removed shortlist leaves the cached list at once.
      onShortlistRemoved: isShortlist
        ? member =>
            queryClient.setQueryData(queryKey, data =>
              data
                ? {
                    ...data,
                    pages: data.pages.map(page => ({
                      ...page,
                      profiles: page.profiles.filter(
                        item => memberKey(item) !== memberKey(member),
                      ),
                    })),
                  }
                : data,
            )
        : undefined,
    });

  const refetch = useCallback(() => query.refetch(), [query]);
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  useRefetchOnFocus(
    useCallback(() => refetchRef.current(), []),
  );

  // Pull to refresh starts again from the first page.
  const refresh = async () => {
    setRefreshing(true);
    try {
      queryClient.setQueryData(queryKey, data =>
        data
          ? {
              pages: data.pages.slice(0, 1),
              pageParams: data.pageParams.slice(0, 1),
            }
          : data,
      );
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  // Mirrors the list for the member profile's Next button.
  const listRef = useRef({ profiles, query });
  listRef.current = { profiles, query };
  const listKey = `activity:${section}`;
  useEffect(
    () =>
      registerProfileList(listKey, {
        ids: () => profileIds(listRef.current.profiles),
        hasMore: () => Boolean(listRef.current.query.hasNextPage),
        loadMore: () =>
          listRef.current.query.isFetchingNextPage
            ? Promise.resolve()
            : listRef.current.query.fetchNextPage(),
      }),
    [listKey],
  );

  const loading = query.isPending && query.isFetching;
  const error = query.isError ? query.error?.message || LOAD_ERROR : '';
  const loadMore = () => {
    if (!query.isFetching && query.hasNextPage) {
      query.fetchNextPage();
    }
  };

  const footer = () => {
    if (query.isFetching && profiles.length && !refreshing) {
      return <ActivityIndicator color={colors.primary} style={styles.footer} />;
    }
    if (!query.isFetching && (error || query.hasNextPage)) {
      return (
        <Pressable
          style={styles.footer}
          accessibilityRole="button"
          // Retry repeats whichever load failed: the next page, or the list.
          onPress={() =>
            error && !query.isFetchNextPageError ? refetch() : loadMore()
          }
        >
          <Text style={styles.more}>{error ? 'Retry' : 'Load more'}</Text>
        </Pressable>
      );
    }
    return null;
  };

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollRevealContext.Provider value={reveal.value}>
      <FlatList
        ref={reveal.scrollRef}
        onScroll={event => reveal.onScroll(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        onLayout={event => reveal.onViewport(event.nativeEvent.layout.height)}
        data={profiles}
        keyExtractor={(item, index) => memberKey(item) || String(index)}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <>
            <Text style={styles.title} accessibilityRole="header">
              {info.title}
            </Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </>
        }
        ListEmptyComponent={
          loading ? (
            <TopiLoader message="Loading profiles..." style={styles.loader} />
          ) : !error ? (
            <Text style={styles.empty}>{info.empty}</Text>
          ) : null
        }
        renderItem={({ item, index }) => (
          <ScrollReveal revealKey={memberKey(item) || String(index)}>
          <ActivityProfileCard
            member={item}
            icon={ICONS[section]}
            iconFilled={FILLED.has(section)}
            description={info.description}
            onOpenProfile={profileId =>
              navigation.navigate('MemberProfile', { profileId, listKey })
            }
          >
            <MemberActionButtons
              state={stateFor(item)}
              busy={busyMember !== null}
              size="small"
              removeLabel={isShortlist ? 'Remove' : undefined}
              onInterest={() => toggleInterest(item)}
              onShortlist={() => toggleShortlist(item)}
            />
          </ActivityProfileCard>
          </ScrollReveal>
        )}
        ListFooterComponent={footer}
      />
      </ScrollRevealContext.Provider>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  loader: { paddingVertical: spacing.xxl },
  content: { padding: spacing.lg },
  title: {
    ...typography.title,
    color: colors.heading,
    marginBottom: spacing.lg,
  },
  error: { ...typography.body, color: colors.error, marginBottom: spacing.md },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  footer: { padding: spacing.lg, alignItems: 'center' },
  more: { ...typography.label, color: colors.primary },
});
