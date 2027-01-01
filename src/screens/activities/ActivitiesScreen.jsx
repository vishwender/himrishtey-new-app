import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  Eye,
  Heart,
  LockOpen,
  Send,
  Users,
} from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import {
  getActivityStats,
  getReceivedInterests,
  getSentInterests,
  getShortlistCount,
} from '../../api/activityApi';
import AnimatedCount from '../../components/AnimatedCount';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import {
  ICON_ROLES,
  colors,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { useAuth } from '../../context/AuthContext';
import useCountUp from '../../hooks/useCountUp';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { TILES, activityCounts } from './activityFeed';

// White tiles: what the member did (Interests Sent, Profiles I Liked), apart
// from the tinted ones beside them, what others did.
const OWN = new Set(['sent', 'likes']);

// Tiles whose icon is turned: Interests Received is the paper plane of
// Interests Sent turned to point down (incoming).
const TURNED = { received: '180deg' };

// Which query (in the order useQueries gets them) each tile's count comes
// from: dashboard/stats, the received and sent interest lists, the
// shortlist count.
const COUNT_SOURCES = {
  viewers: 0,
  contacts: 0,
  likedYou: 0,
  likes: 0,
  received: 1,
  sent: 2,
  shortlisted: 3,
};

const FAILED_MESSAGE =
  'Some activity counts are unavailable. Pull down or tap Retry.';

const ICONS = {
  viewers: Eye,
  contacts: LockOpen,
  sent: Send,
  received: Send,
  likedYou: Heart,
  likes: Heart,
  shortlisted: Bookmark,
};

// Tiles whose icon is solid: likes received, to tell them from the
// outline heart of the profiles the member liked.
const FILLED = new Set(['likedYou']);

// Activities tab. Profile Views as a large card, then
// "Interests & Matches": interests received and sent, Liked You and
// Profiles I Liked as tiles two a row, then Shortlisted and Contacts Viewed
// as full-width rows (TILES' layout), each opening its list. The counts
// are cached (TanStack Query): showing the tab again shows them at once,
// counting up again, and refreshes them in the background; if some fail,
// the rest still show and a Retry appears.
export default function ActivitiesScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const [refreshing, setRefreshing] = useState(false);
  // Bumped each time the tab is shown, so the counts count up again.
  const [replay, setReplay] = useState(0);

  // The four sources of the counts, cached: coming back shows them at once
  // and refreshes them in the background. A failed one keeps what it
  // loaded last (its count stays) and the error shows with Retry.
  const enabled = memberId != null;
  const queries = useQueries({
    queries: [
      {
        queryKey: queryKeys.activityStats(memberId),
        queryFn: getActivityStats,
        enabled,
      },
      {
        queryKey: queryKeys.interests(memberId, 'received'),
        queryFn: getReceivedInterests,
        enabled,
      },
      {
        queryKey: queryKeys.interests(memberId, 'sent'),
        queryFn: getSentInterests,
        enabled,
      },
      {
        queryKey: queryKeys.shortlistCount(memberId),
        queryFn: getShortlistCount,
        enabled,
      },
    ],
  });
  const counts = activityCounts(
    queries.map(query =>
      query.data === undefined
        ? { status: 'rejected' }
        : { status: 'fulfilled', value: query.data },
    ),
  ).counts;
  const failed = queries.some(query => query.isError);
  // A tile's count is loading until its source has loaded once.
  const loadingFor = key => queries[COUNT_SOURCES[key]]?.isPending ?? false;

  const queriesRef = useRef(queries);
  queriesRef.current = queries;
  const refetchAll = useCallback(
    () => Promise.all(queriesRef.current.map(query => query.refetch())),
    [],
  );
  useRefetchOnFocus(refetchAll, () => setReplay(value => value + 1));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  };

  const open = tile => navigation.navigate(tile.screen, tile.params);
  const hero = TILES.find(tile => tile.layout === 'hero');
  const grid = TILES.filter(tile => tile.layout === 'grid');
  const rows = TILES.filter(tile => tile.layout === 'row');

  return (
    <Screen
      style={styles.screen}
      edges={['left', 'right']}
      header={<AppHeader title="Activities" />}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        {failed ? (
          <View style={styles.errorBox}>
            <Text style={styles.muted}>{FAILED_MESSAGE}</Text>
            <Pressable onPress={refetchAll} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {hero ? (
          <Pressable
            style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
            onPress={() => open(hero)}
            accessibilityRole="button"
            accessibilityLabel={tileLabel(hero, counts[hero.key])}
          >
            <View style={styles.heroTop}>
              <Eye size={20} color={colors.onPrimary} />
              <Text style={styles.heroTitle}>{hero.title}</Text>
              <ArrowUpRight size={18} color={colors.onPrimary} />
            </View>
            <View style={styles.heroBottom}>
              <View style={styles.fill}>
                <Count
                  value={counts[hero.key]}
                  loading={loadingFor(hero.key)}
                  replay={replay}
                  style={styles.heroCount}
                  spinner={colors.onPrimary}
                />
                <Text style={styles.heroSubtitle}>{hero.subtitle}</Text>
              </View>
              <View style={styles.heroIcon}>
                <Users size={24} color={colors.onPrimary} />
              </View>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Interests & Matches
          </Text>
          <Text style={styles.muted}>Activity overview</Text>
        </View>

        <View style={styles.grid}>
          {inPairs(grid).map(pair => (
            <View key={pair[0].key} style={styles.gridRow}>
              {pair.map(tile => {
                const Icon = ICONS[tile.key];
                return (
                  <Pressable
                    key={tile.key}
                    style={({ pressed }) => [
                      styles.tile,
                      tileFill(tile.key, Icon),
                      pressed && styles.pressed,
                    ]}
                    onPress={() => open(tile)}
                    accessibilityRole="button"
                    accessibilityLabel={tileLabel(tile, counts[tile.key])}
                  >
                    <View style={styles.tileHeader}>
                      <IconSquare
                        icon={Icon}
                        tinted={OWN.has(tile.key)}
                        turn={TURNED[tile.key]}
                        filled={FILLED.has(tile.key)}
                      />
                      <Count
                        value={counts[tile.key]}
                        loading={loadingFor(tile.key)}
                        replay={replay}
                      />
                    </View>
                    <Text style={styles.tileTitle}>{tile.title}</Text>
                    <Text style={styles.muted}>{tile.subtitle}</Text>
                  </Pressable>
                );
              })}
              {pair.length < 2 ? <View style={styles.fill} /> : null}
            </View>
          ))}
        </View>

        {rows.map(tile => {
          const Icon = ICONS[tile.key];
          return (
            <Pressable
              key={tile.key}
              style={({ pressed }) => [
                styles.row,
                tileFill(tile.key, Icon),
                pressed && styles.pressed,
              ]}
              onPress={() => open(tile)}
              accessibilityRole="button"
              accessibilityLabel={tileLabel(tile, counts[tile.key])}
            >
              <IconSquare icon={Icon} />
              <View style={styles.fill}>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.muted}>{tile.subtitle}</Text>
              </View>
              <Count
                value={counts[tile.key]}
                loading={loadingFor(tile.key)}
                replay={replay}
              />
              <ChevronRight size={20} color={ICON_ROLES.navigation} />
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

// "Liked You, 4": the tile's title and its count, when loaded.
function tileLabel(tile, count) {
  return `${tile.title}${
    count === null || count === undefined ? '' : `, ${count}`
  }`;
}

// Items two a row.
function inPairs(items) {
  const pairs = [];
  for (let i = 0; i < items.length; i += 2) {
    pairs.push(items.slice(i, i + 2));
  }
  return pairs;
}

// A tile's background: its icon's pale tint, or white with an outline for
// the member's own actions (OWN).
function tileFill(key, Icon) {
  const { soft } = iconTone(Icon);
  return OWN.has(key)
    ? { backgroundColor: colors.surface, borderColor: colors.border }
    : { backgroundColor: soft, borderColor: soft };
}

// A tile's icon in a white square, or in its pale tint (`tinted`) on a
// white tile.
function IconSquare({ icon: Icon, turn, filled = false, tinted = false }) {
  return (
    <View
      style={[styles.icon, tinted && { backgroundColor: iconTone(Icon).soft }]}
    >
      <View style={turn ? { transform: [{ rotate: turn }] } : null}>
        <DuotoneIcon icon={Icon} size={20} filled={filled} />
      </View>
    </View>
  );
}

// A count, a spinner until it first loads, or a dash when it failed to
// load. A loaded count counts up from 0 (CountUp), and again each time the
// tab is shown (a new `replay`).
function Count({ value, loading, replay, style, spinner = colors.primary }) {
  if (loading) {
    return <ActivityIndicator size="small" color={spinner} />;
  }
  const total = Number(value);
  if (value === null || value === undefined || !Number.isFinite(total)) {
    return <Text style={[styles.count, style]}>{value ?? '—'}</Text>;
  }
  return (
    <CountUp total={total} replay={replay} style={[styles.count, style]} />
  );
}

// How long the tiles' counts take to reach their totals.
const COUNT_DURATION = 2000;

// Counts from 0 up to `total` over COUNT_DURATION, again from 0 on a new
// `replay`, and glides on when the total changes (useCountUp's `count`,
// driven in JS so the text receives every frame; at once with Remove
// animations on).
function CountUp({ total, replay, style }) {
  const { count } = useCountUp(total, replay, COUNT_DURATION);
  return <AnimatedCount progress={count} style={style} />;
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg },
  errorBox: { marginBottom: spacing.md },
  retry: {
    ...typography.label,
    color: colors.primary,
    paddingVertical: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  fill: { flex: 1 },
  // Profile Views: the large card at the top, in the brand's crimson.
  hero: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    ...shadows.card,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroTitle: { ...typography.heading, color: colors.onPrimary, flex: 1 },
  heroBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  heroCount: { fontSize: 32, lineHeight: 38, color: colors.onPrimary },
  heroSubtitle: { ...typography.body, color: colors.onPrimary },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.heroIconFill,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.heading, color: colors.heading },
  grid: { gap: spacing.md },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  tile: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    ...shadows.card,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  // Contacts Viewed: a full-width row under the grid.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    ...shadows.card,
  },
  count: { ...typography.title, color: colors.text },
  tileTitle: { ...typography.label, color: colors.heading },
  muted: { ...typography.caption, color: colors.textSecondary },
});
