import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Bookmark, Eye, Heart, LockOpen } from 'lucide-react-native';

import { getDiscoverProfiles } from '../../api/discoverApi';
import Screen from '../../components/Screen';
import ActivityProfileCard from '../../components/activity/ActivityProfileCard';
import ScrollReveal, {
  ScrollRevealContext,
  useScrollRevealHost,
} from '../../components/profile/ScrollReveal';
import MemberActionButtons from '../../components/home/MemberActionButtons';
import useMemberActions from '../../hooks/useMemberActions';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, spacing, typography } from '../../theme';
import { memberKey, mergeProfiles } from '../home/discoverFeed';
import { SECTIONS } from './activityFeed';

// Coming back reloads at most this many pages (see reload).
const MAX_RELOAD_PAGES = 10;

const ICONS = {
  viewed_you: Eye,
  contacts_viewed: LockOpen,
  liked_profiles: Heart,
  shortlisted: Bookmark,
};
// Everyone in these lists is liked or shortlisted: their icon is solid.
const FILLED = new Set(['liked_profiles', 'shortlisted']);

// One of the Activities profile lists (route.params.section:
// viewed_you, contacts_viewed, liked_profiles or shortlisted), from
// discover/profiles. Reloads when shown, as many pages as were loaded (up
// to MAX_RELOAD_PAGES), keeping the list on screen meanwhile; "Load more"
// fetches the next page; pull to refresh starts again from the first.
// Each card has Send Interest / Cancel Interest and Shortlist / Shortlisted
// (useMemberActions, from the API's interest_status, interest_id and
// is_shortlisted); in the Shortlisted list the second button is Remove,
// which asks first and drops the card.
export default function ActivityProfilesScreen({ route }) {
  const section = route?.params?.section;
  const info = SECTIONS[section] || {
    title: 'Profiles',
    description: '',
    empty: 'No profiles found.',
  };
  const navigation = useNavigation();
  const [profiles, setProfiles] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const busy = useRef(false);
  const isShortlist = section === 'shortlisted';
  // The cards rise into view as the list scrolls (ScrollReveal), as on the
  // member profile.
  const reveal = useScrollRevealHost();
  const { stateFor, toggleInterest, toggleShortlist, busyMember, reset } =
    useMemberActions({
      confirmRemove: isShortlist,
      onShortlistRemoved: isShortlist
        ? member =>
            setProfiles(previous =>
              previous.filter(item => memberKey(item) !== memberKey(member)),
            )
        : undefined,
    });

  // Pages loaded so far, so coming back reloads as many (see reload).
  const pages = useRef(0);
  // Which load failed ('more' or 'reload'), so Retry repeats it.
  const failed = useRef(null);

  // Loads the next page (cursor) onto the list.
  const load = useCallback(
    async next => {
      if (busy.current || !next) {
        return;
      }
      busy.current = true;
      const id = ++sequence.current;
      setLoading(true);
      setError('');
      try {
        const result = await getDiscoverProfiles({ section, cursor: next });
        if (id !== sequence.current) {
          return;
        }
        setProfiles(previous => mergeProfiles(previous, result.profiles));
        setCursor(result.nextCursor);
        pages.current += 1;
      } catch (err) {
        if (id === sequence.current) {
          failed.current = 'more';
          setError(err?.message || 'Unable to load profiles.');
        }
      } finally {
        if (id === sequence.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [section],
  );

  // Loads the list afresh from its first page, `count` pages of it (fewer
  // if it has fewer), and replaces the list once all have come, so coming
  // back to the screen keeps what was loaded and where it was scrolled. A
  // failure keeps the list as it was, with the error.
  const reload = useCallback(
    async count => {
      busy.current = true;
      const id = ++sequence.current;
      setLoading(true);
      setError('');
      try {
        const want = Math.min(Math.max(count, 1), MAX_RELOAD_PAGES);
        let list = [];
        let next = null;
        let loaded = 0;
        do {
          const result = await getDiscoverProfiles({ section, cursor: next });
          if (id !== sequence.current) {
            return;
          }
          list = mergeProfiles(list, result.profiles);
          next = result.nextCursor;
          loaded += 1;
        } while (loaded < want && next);
        // A fresh list: the API's state is now newer than this session's.
        reset();
        setProfiles(list);
        setCursor(next);
        pages.current = loaded;
      } catch (err) {
        if (id === sequence.current) {
          failed.current = 'reload';
          setError(err?.message || 'Unable to load profiles.');
        }
      } finally {
        if (id === sequence.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [section, reset],
  );

  // Mirrors the list for the member profile's Next button.
  const listRef = useRef({ profiles, cursor });
  listRef.current = { profiles, cursor };
  const listKey = `activity:${section}`;
  useEffect(
    () =>
      registerProfileList(listKey, {
        ids: () => profileIds(listRef.current.profiles),
        hasMore: () => Boolean(listRef.current.cursor),
        loadMore: () => load(listRef.current.cursor),
      }),
    [listKey, load],
  );

  useFocusEffect(
    useCallback(() => {
      reload(pages.current);
      return () => {
        sequence.current += 1;
        busy.current = false;
      };
    }, [reload]),
  );

  const footer = () => {
    if (loading && profiles.length) {
      return <ActivityIndicator color={colors.primary} style={styles.footer} />;
    }
    if (!loading && (error || cursor)) {
      return (
        <Pressable
          style={styles.footer}
          accessibilityRole="button"
          onPress={() =>
            error && failed.current === 'reload'
              ? reload(pages.current)
              : load(cursor)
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
            refreshing={loading && !profiles.length}
            onRefresh={() => reload(1)}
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
          !loading && !error ? (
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
