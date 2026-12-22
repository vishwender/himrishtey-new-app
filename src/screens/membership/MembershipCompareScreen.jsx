import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleX } from 'lucide-react-native';

import { getMemberships } from '../../api/membershipApi';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import {
  colors,
  iconColor,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { compareRows } from './membershipFeed';
import { tierIcon } from './tierIcon';

// "Compare Plans" (signed-in stack; from Membership Plans): every
// membership type side by side, one column each in tier order, and one row
// per service any type lists in its `plan_guide` (compareRows), with a tick
// where that type lists the service and a cross where it does not. It reads
// the same cached query as Membership Plans (`membershipTypes`), so it shows
// at once when that screen has loaded it; refetched each time it is shown
// again and on pull to refresh.
//
// The column headings stay at the top while the rows scroll. With more
// types than fit a phone's width (MAX_FITTING), the whole table scrolls
// sideways instead, and the headings no longer stay.
const COLUMN_WIDTH = 64;
const MAX_FITTING = 4;

function rowLabel(row, columns) {
  const parts = columns.map(
    (column, i) =>
      `${column.shortName} ${row.included[i] ? 'included' : 'not included'}`,
  );
  return `${row.label}: ${parts.join(', ')}`;
}

function HeadingRow({ columns, wide }) {
  return (
    <View style={[styles.headRow, wide ? null : styles.headCard]}>
      <Text style={[styles.featureCell, styles.headLabel]}>Services</Text>
      {columns.map(column => {
        const Icon = tierIcon(column.name);
        return (
          <View
            key={String(column.id)}
            style={styles.headCell}
            accessible
            accessibilityLabel={column.name}
          >
            <View
              style={[styles.tierIcon, { backgroundColor: iconTone(Icon).soft }]}
            >
              <Icon size={18} color={iconColor(Icon)} />
            </View>
            <Text style={styles.headName}>{column.shortName}</Text>
          </View>
        );
      })}
    </View>
  );
}

function ServiceRows({ columns, rows, wide }) {
  return (
    <View style={wide ? null : styles.bodyCard}>
      {rows.map((row, index) => (
        <View
          key={row.key}
          style={[styles.row, index > 0 && styles.rowDivider]}
          accessible
          accessibilityLabel={rowLabel(row, columns)}
        >
          <Text style={[styles.featureCell, styles.feature]}>{row.label}</Text>
          {row.included.map((included, i) => {
            const Icon = included ? CircleCheck : CircleX;
            return (
              <View
                key={String(columns[i].id)}
                style={styles.cell}
                testID={included ? 'included' : 'not-included'}
              >
                <Icon size={22} color={iconColor(Icon)} />
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function MembershipCompareScreen() {
  const { user } = useAuth();
  const memberId = user?.id;
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const typesQuery = useQuery({
    queryKey: queryKeys.membershipTypes(memberId),
    queryFn: getMemberships,
    select: compareRows,
  });
  const { columns, rows } = typesQuery.data ?? { columns: [], rows: [] };
  const loading = typesQuery.isPending && typesQuery.isFetching;
  const error = typesQuery.isError
    ? typesQuery.error?.message || 'Unable to load membership plans.'
    : '';
  useRefetchOnFocus(() => typesQuery.refetch());

  const refresh = async () => {
    setRefreshing(true);
    try {
      await typesQuery.refetch();
    } finally {
      if (alive.current) {
        setRefreshing(false);
      }
    }
  };

  const ready = columns.length > 0 && rows.length > 0;
  const wide = columns.length > MAX_FITTING;

  const intro = (
    <View>
      <Text style={styles.title} accessibilityRole="header">
        Compare Plans
      </Text>
      <Text style={styles.muted}>See what each membership offers.</Text>
      {loading ? (
        <TopiLoader
          message="Loading membership plans..."
          style={styles.loader}
        />
      ) : null}
      {error ? (
        <View accessibilityLiveRegion="polite">
          <Text style={styles.error}>{error}</Text>
          <Pressable
            onPress={() => typesQuery.refetch()}
            style={styles.retry}
            accessibilityRole="button"
          >
            <Text style={styles.link}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && !ready ? (
        <Text style={styles.empty}>
          No membership plans are currently available.
        </Text>
      ) : null}
    </View>
  );

  let table = null;
  if (ready && wide) {
    table = (
      <ScrollView
        horizontal
        style={[styles.wideCard, styles.tableGap]}
        contentContainerStyle={styles.wideContent}
      >
        <View>
          <HeadingRow columns={columns} wide />
          <ServiceRows columns={columns} rows={rows} wide />
        </View>
      </ScrollView>
    );
  } else if (ready) {
    table = [
      <HeadingRow key="head" columns={columns} />,
      <ServiceRows key="rows" columns={columns} rows={rows} />,
    ];
  }

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        // The column headings (the second child) stay at the top.
        stickyHeaderIndices={ready && !wide ? [1] : undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        {intro}
        {table}
      </ScrollView>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  muted: { ...typography.body, color: colors.textSecondary },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error, marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  loader: { marginVertical: spacing.lg },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  tableGap: { marginTop: spacing.lg },
  // Narrow tables are two pieces of one card, so the headings can stay at
  // the top: the heading row is the card's top, the rows its bottom.
  headCard: {
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  bodyCard: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.border,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  wideCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  wideContent: { flexGrow: 1 },
  headRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headLabel: { ...typography.caption, color: colors.textSecondary },
  headCell: { width: COLUMN_WIDTH, alignItems: 'center', gap: spacing.xs },
  tierIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headName: {
    ...typography.caption,
    color: colors.text,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  // The service names take the room the columns leave (at least 120 dp, so
  // a wide table scrolls rather than squeezing them).
  featureCell: { flex: 1, minWidth: 120, paddingHorizontal: spacing.md },
  feature: { ...typography.label, color: colors.text },
  cell: { width: COLUMN_WIDTH, alignItems: 'center' },
});
