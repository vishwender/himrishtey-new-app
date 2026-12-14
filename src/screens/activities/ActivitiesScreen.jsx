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
  Bookmark,
  Eye,
  Heart,
  Inbox,
  LockOpen,
  Send,
} from 'lucide-react-native';

import {
  getActivityStats,
  getReceivedInterests,
  getSentInterests,
  getShortlistCount,
} from '../../api/activityApi';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import {
  colors,
  iconColor,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';
import { TILES, activityCounts } from './activityFeed';

const ICONS = {
  viewers: Eye,
  contacts: LockOpen,
  sent: Send,
  received: Inbox,
  likes: Heart,
  shortlisted: Bookmark,
};

// Activities tab: "My Activity" with six tiles (count, title, line), each
// opening its list. Counts reload whenever the tab is shown; if some fail,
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
        <View style={styles.grid}>
          {TILES.map(tile => {
            const Icon = ICONS[tile.key];
            const count = counts[tile.key];
            return (
              <Pressable
                key={tile.key}
                style={styles.tile}
                onPress={() => navigation.navigate(tile.screen, tile.params)}
                accessibilityRole="button"
                accessibilityLabel={`${tile.title}${
                  count === null || count === undefined ? '' : `, ${count}`
                }`}
              >
                <View style={styles.tileHeader}>
                  <View
                    style={[
                      styles.icon,
                      { backgroundColor: iconTone(Icon).soft },
                    ]}
                  >
                    <Icon size={22} color={iconColor(Icon)} />
                  </View>
                  {loading ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text style={styles.count}>{count ?? '—'}</Text>
                  )}
                </View>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.muted}>{tile.subtitle}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  tile: {
    width: '48%',
    minHeight: 160,
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  icon: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  count: { ...typography.title, color: colors.text },
  tileTitle: { ...typography.label, color: colors.heading },
  muted: { ...typography.caption, color: colors.textSecondary },
});
