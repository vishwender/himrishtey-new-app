import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQueries, useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleX } from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import { getMembershipPlans, getMemberships } from '../../api/membershipApi';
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
import { compareRows, glanceGroups } from './membershipFeed';
import { tierIcon } from './tierIcon';

// "Compare Plans" (signed-in stack; from Membership Plans), in two parts,
// because services belong to a membership type but length, contact views
// and price belong to each of its plans:
//
// Plans at a glance: one row per plan, grouped under its type in tier
// order, with Duration (durationLabel: '5 months', '1 year'), Contacts and
// Price (glanceGroups). Each type's plans are `memberships/{id}/plans`, the
// same cached query Membership Plans fills when a type is selected (loaded
// once, and again on pull to refresh); a type whose plans fail says so with
// Retry.
//
// What's included: every type side by side, one column each in tier order,
// and one row per service of the app's fixed list (COMPARE_SERVICES, by the
// user's choice, not the admin's `plan_guide`), with a tick where that
// type's tier includes it, a cross where it does not, and a dash for a type
// that is none of the four tiers. The types are the same cached query as
// Membership Plans (`membershipTypes`), refetched each time it is shown
// again and on pull to refresh. Its column headings stay at the top while
// its rows scroll. With more types than fit a phone's width (MAX_FITTING), that table scrolls
// sideways instead, and the headings no longer stay.
const COLUMN_WIDTH = 64;
const MAX_FITTING = 4;

function rowLabel(row, columns) {
  const parts = columns.map(
    (column, i) =>
      `${column.shortName} ${
        row.included[i] === null
          ? 'not known'
          : row.included[i]
          ? 'included'
          : 'not included'
      }`,
  );
  return `${row.label}: ${parts.join(', ')}`;
}

function HeadingRow({ columns, wide }) {
  return (
    <View style={[styles.headRow, wide ? null : styles.headCard]}>
      <Text
        style={[styles.featureCell, styles.headLabel, styles.servicesLabel]}
      >
        Services
      </Text>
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
              style={[
                styles.tierIcon,
                { backgroundColor: iconTone(Icon).soft },
              ]}
            >
              <DuotoneIcon icon={Icon} size={18} />
            </View>
            <Text style={styles.headName} numberOfLines={2}>
              {column.shortName}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Plans at a glance: a card with a heading row, then each type's name and
// its plans' rows (see glanceGroups), each read as one line by screen
// readers.
function GlanceTable({ groups, onRetry }) {
  return (
    <View style={styles.glanceCard}>
      <View style={[styles.glanceRow, styles.glanceHead]}>
        <Text style={[styles.glancePlan, styles.headLabel]}>Plan</Text>
        <Text style={[styles.durationCol, styles.headLabel]}>Duration</Text>
        <Text style={[styles.contactsCol, styles.headLabel]}>Contacts</Text>
        <Text style={[styles.priceCol, styles.headLabel]}>Price</Text>
      </View>
      {groups.map((group, index) => {
        const Icon = tierIcon(group.name);
        return (
          <View key={String(group.id)}>
            <View
              style={[
                styles.groupTitle,
                index > 0 && styles.rowDivider,
                { backgroundColor: iconTone(Icon).soft },
              ]}
            >
              <Icon size={16} color={iconColor(Icon)} />
              <Text style={styles.groupName} accessibilityRole="header">
                {group.name}
              </Text>
            </View>
            {group.status === 'loading' ? (
              <Text style={styles.groupNote}>Loading plans…</Text>
            ) : null}
            {group.status === 'empty' ? (
              <Text style={styles.groupNote}>No plans listed.</Text>
            ) : null}
            {group.status === 'failed' ? (
              <View style={styles.groupFailed}>
                <Text style={styles.groupNote}>Unable to load plans.</Text>
                <Pressable
                  onPress={() => onRetry(index)}
                  style={styles.retry}
                  accessibilityRole="button"
                  accessibilityLabel={`Retry ${group.name} plans`}
                >
                  <Text style={styles.link}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            {group.rows.map(row => (
              <View
                key={row.key}
                style={[styles.glanceRow, styles.rowDivider]}
                accessible
                accessibilityLabel={`${row.name}: ${row.duration}, ${row.contacts} contacts, ${row.price}`}
              >
                <Text style={[styles.glancePlan, styles.feature]}>
                  {row.name}
                </Text>
                <Text style={[styles.durationCol, styles.value]}>
                  {row.duration}
                </Text>
                <Text style={[styles.contactsCol, styles.value]}>
                  {row.contacts}
                </Text>
                <Text style={[styles.priceCol, styles.price]}>{row.price}</Text>
              </View>
            ))}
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
          style={[
            styles.row,
            index > 0 && styles.rowDivider,
            index % 2 === 1 && styles.rowShaded,
          ]}
          accessible
          accessibilityLabel={rowLabel(row, columns)}
        >
          <Text style={[styles.featureCell, styles.feature]}>{row.label}</Text>
          {row.included.map((included, i) => {
            if (included === null) {
              return (
                <View
                  key={String(columns[i].id)}
                  style={styles.cell}
                  testID="unknown"
                >
                  <Text style={styles.unknown}>—</Text>
                </View>
              );
            }
            const Icon = included ? CircleCheck : CircleX;
            return (
              <View
                key={String(columns[i].id)}
                style={styles.cell}
                testID={included ? 'included' : 'not-included'}
              >
                <DuotoneIcon icon={Icon} size={22} />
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

  // Each type's plans, for Plans at a glance (same query as Membership
  // Plans, so one loaded there shows at once).
  const plansQueries = useQueries({
    queries: columns.map(column => ({
      queryKey: queryKeys.membershipPlans(memberId, column.id),
      queryFn: async () => (await getMembershipPlans(column.id)).plans,
      staleTime: Infinity,
    })),
  });
  const groups = glanceGroups(
    columns,
    plansQueries.map(query => query.data ?? null),
    plansQueries.map(query => query.isError),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        typesQuery.refetch(),
        ...plansQueries.map(query => query.refetch()),
      ]);
    } finally {
      if (alive.current) {
        setRefreshing(false);
      }
    }
  };

  const ready = columns.length > 0;
  const hasServices = ready && rows.length > 0;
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

  // Plans at a glance, then the heading of the services table below it.
  const glance = ready ? (
    <View>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Plans at a glance
      </Text>
      <GlanceTable
        groups={groups}
        onRetry={index => plansQueries[index]?.refetch()}
      />
      {hasServices ? (
        <Text style={styles.sectionTitle} accessibilityRole="header">
          What's included
        </Text>
      ) : null}
    </View>
  ) : null;

  let table = null;
  if (hasServices && wide) {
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
  } else if (hasServices) {
    table = [
      <HeadingRow key="head" columns={columns} />,
      <ServiceRows key="rows" columns={columns} rows={rows} />,
    ];
  }

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        // The services table's column headings (the third child) stay at
        // the top.
        stickyHeaderIndices={hasServices && !wide ? [2] : undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        {intro}
        {glance}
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
  tableGap: { marginTop: spacing.sm },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  glanceCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.card,
  },
  glanceHead: {
    minHeight: 40,
    backgroundColor: colors.surfaceSoft,
  },
  groupTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  groupName: { ...typography.label, color: colors.heading },
  groupNote: {
    ...typography.caption,
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  groupFailed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingRight: spacing.md,
  },
  glanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  // Fixed value columns, so every row and the heading line up; the plan
  // name takes the room they leave.
  glancePlan: { flex: 1, paddingRight: spacing.sm },
  durationCol: { width: 84, textAlign: 'left' },
  contactsCol: { width: 64, textAlign: 'center' },
  priceCol: { width: 72, textAlign: 'right' },
  value: { ...typography.body, color: colors.text },
  price: { ...typography.label, color: colors.heading },
  // Narrow tables are two pieces of one card, so the headings can stay at
  // the top: the heading row is the card's top, the rows its bottom.
  headCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
    ...shadows.card,
  },
  bodyCard: {
    overflow: 'hidden',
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
    alignItems: 'flex-start',
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headLabel: { ...typography.caption, color: colors.textSecondary },
  // "Services" sits level with the column names, below the icons.
  servicesLabel: { alignSelf: 'flex-end' },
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
  rowShaded: { backgroundColor: colors.surfaceSoft },
  // The service names take the room the columns leave (at least 120 dp, so
  // a wide table scrolls rather than squeezing them).
  featureCell: { flex: 1, minWidth: 120, paddingHorizontal: spacing.md },
  feature: { ...typography.label, color: colors.text },
  cell: { width: COLUMN_WIDTH, alignItems: 'center' },
  unknown: { ...typography.body, color: colors.textSecondary },
});
