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
// discover/profiles. Reloads when shown; "Load more" fetches the next page.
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

  const load = useCallback(
    async (next = null) => {
      if (busy.current && next) {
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
        if (!next) {
          // A fresh list: the API's state is now newer than this session's.
          reset();
        }
        setProfiles(previous =>
          mergeProfiles(next ? previous : [], result.profiles),
        );
        setCursor(result.nextCursor);
      } catch (err) {
        if (id === sequence.current) {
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
      load();
      return () => {
        sequence.current += 1;
        busy.current = false;
      };
    }, [load]),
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
          onPress={() => load(error && !profiles.length ? null : cursor)}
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
            onRefresh={() => load()}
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
