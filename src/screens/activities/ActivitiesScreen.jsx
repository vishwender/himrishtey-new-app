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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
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
import useCountUp from '../../hooks/useCountUp';
import { TILES, activityCounts } from './activityFeed';

// Tiles whose icon is drawn in crimson rather than its usual colour (the
// user's choice for Interests Sent).
const CRIMSON = new Set(['sent']);

// Tiles whose icon is turned: Interests Received is the paper plane of
// Interests Sent turned to point down (incoming).
const TURNED = { received: '180deg' };

const ICONS = {
  viewers: Eye,
  contacts: LockOpen,
  sent: Send,
  received: Send,
  likes: Heart,
  shortlisted: Bookmark,
};

// Activities tab: "My Activity". Profile Views as a large card, then "Your
// Connections": four tiles two a row and Contacts Viewed as a full-width
// row (TILES' layout), each opening its list. Counts reload whenever the tab is shown; if some fail,
// the rest still show and a Retry appears.
export default function ActivitiesScreen() {
  const navigation = useNavigation();
  const request = useRef(0);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    const results = await Promise.allSettled([
      getActivityStats(),
      getReceivedInterests(),
      getSentInterests(),
      getShortlistCount(),
    ]);
    if (id !== request.current) {
      return;
    }
    const result = activityCounts(results);
    setCounts(result.counts);
    setError(
      result.failed
        ? 'Some activity counts are unavailable. Pull down or tap Retry.'
        : '',
    );
    setLoading(false);
  }, []);

  const open = tile => navigation.navigate(tile.screen, tile.params);
  const hero = TILES.find(tile => tile.layout === 'hero');
  const grid = TILES.filter(tile => tile.layout === 'grid');
  const rows = TILES.filter(tile => tile.layout === 'row');

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        request.current += 1;
      };
    }, [load]),
  );

  return (
    <Screen
      style={styles.screen}
      edges={['left', 'right']}
      header={<AppHeader title="My Activity" />}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.muted}>{error}</Text>
            <Pressable onPress={load} accessibilityRole="button">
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
                  loading={loading}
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
                      { backgroundColor: toneFor(tile.key, Icon).soft },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => open(tile)}
                    accessibilityRole="button"
                    accessibilityLabel={tileLabel(tile, counts[tile.key])}
                  >
                    <View style={styles.tileHeader}>
                      <IconSquare
                        icon={Icon}
                        tone={toneFor(tile.key, Icon)}
                        turn={TURNED[tile.key]}
                      />
                      <Count value={counts[tile.key]} loading={loading} />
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
                { backgroundColor: toneFor(tile.key, Icon).soft },
                pressed && styles.pressed,
              ]}
              onPress={() => open(tile)}
              accessibilityRole="button"
              accessibilityLabel={tileLabel(tile, counts[tile.key])}
            >
              <IconSquare icon={Icon} tone={toneFor(tile.key, Icon)} />
              <View style={styles.fill}>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.muted}>{tile.subtitle}</Text>
              </View>
              <Count value={counts[tile.key]} loading={loading} />
              <ChevronRight size={20} color={ICON_ROLES.navigation} />
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

// "Likes, 4": the tile's title and its count, when loaded.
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

// A tile's icon in its tinted square.
// A tile's icon colour and its pale tint (the card's background): the
// icon's own, or crimson for the tiles in CRIMSON.
function toneFor(key, Icon) {
  return CRIMSON.has(key)
    ? { color: colors.primary, soft: colors.primarySoft }
    : iconTone(Icon);
}

// A tile's icon in a white square on the tinted card.
function IconSquare({ icon: Icon, tone, turn }) {
  return (
    <View style={styles.icon}>
      <View style={turn ? { transform: [{ rotate: turn }] } : null}>
        <Icon size={20} color={tone.color} />
      </View>
    </View>
  );
}

// A count, a spinner while loading, or a dash when it failed to load. A
// loaded count counts up from 0 (CountUp), so it does each time the tab
// loads, as the spinner comes first.
function Count({ value, loading, style, spinner = colors.primary }) {
  if (loading) {
    return <ActivityIndicator size="small" color={spinner} />;
  }
  const total = Number(value);
  if (value === null || value === undefined || !Number.isFinite(total)) {
    return <Text style={[styles.count, style]}>{value ?? '—'}</Text>;
  }
  return <CountUp total={total} style={[styles.count, style]} />;
}

// How long the tiles' counts take to reach their totals.
const COUNT_DURATION = 2000;

// Counts from 0 up to `total` over COUNT_DURATION (useCountUp: native driver,
// at once with Remove animations on).
function CountUp({ total, style }) {
  const { progress } = useCountUp(total, undefined, COUNT_DURATION);
  return <AnimatedCount progress={progress} style={style} />;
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
