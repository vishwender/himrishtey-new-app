import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  BellRing,
  CalendarClock,
  Eye,
  Heart,
  Inbox,
  LockOpen,
  Send,
  Wallet,
  X,
} from 'lucide-react-native';

import DuotoneIcon from '../DuotoneIcon';
import { useNotifications } from '../../context/NotificationContext';
import { pushRoute } from '../../services/pushNotifications';
import { timeAgo } from '../../services/unreadNotifications';
import {
  colors,
  ICON_ROLES,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';

// Each card's `icon` name: a reminder's from buildReminders, a push's from
// pushIcon (by its type).
const CARD_ICONS = {
  wallet: Wallet,
  calendarClock: CalendarClock,
  inbox: Inbox,
  send: Send,
  eye: Eye,
  heart: Heart,
  lockOpen: LockOpen,
  bell: BellRing,
};

// Dropdown panel under the AppHeader listing the reminders, then the push
// notifications not read yet (with when they arrived). `top` is where the
// panel starts (below the header). Rechecks when opened; tapping an item
// marks it read, closes the panel and opens its screen: a reminder's
// `route` (low balance → Wallet, membership expiry → Membership), a push's
// pushRoute (the screen its notification opens; a read push leaves the
// list).
export default function NotificationsPanel({ visible, onClose, top = 0 }) {
  const {
    items,
    unreadCount,
    loading,
    errors,
    refresh,
    markRead,
    markAllRead,
  } = useNotifications();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const open = item => {
    markRead(item.id);
    const route = item.push
      ? pushRoute(item.push)
      : item.route && { name: item.route };
    if (route) {
      onClose();
      if (route.params) {
        navigation.navigate(route.name, route.params);
      } else {
        navigation.navigate(route.name);
      }
    }
  };

  useEffect(() => {
    if (visible) {
      refresh();
    }
  }, [visible, refresh]);

  const panelTop = Math.max(
    insets.top,
    Math.min(top, height - insets.bottom - 160),
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close notifications"
        />
        <View
          style={[
            styles.panel,
            {
              marginTop: panelTop,
              maxHeight: Math.max(
                160,
                height - panelTop - insets.bottom - spacing.md,
              ),
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.heading}>
            <Text style={styles.title} accessibilityRole="header">
              Notifications
            </Text>
            <Pressable
              onPress={onClose}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={24} color={ICON_ROLES.close} />
            </Pressable>
          </View>
          {visible ? (
            <ScrollView
              contentContainerStyle={styles.content}
              refreshControl={
                <RefreshControl
                  refreshing={loading}
                  onRefresh={refresh}
                  colors={[colors.primary]}
                />
              }
            >
              {unreadCount ? (
                <Pressable
                  onPress={markAllRead}
                  style={styles.link}
                  accessibilityRole="button"
                >
                  <Text style={styles.linkText}>Mark all as read</Text>
                </Pressable>
              ) : null}
              {errors.length ? (
                <View style={styles.errors} accessibilityLiveRegion="polite">
                  {errors.map(error => (
                    <Text key={error} style={styles.error}>
                      {error}
                    </Text>
                  ))}
                  {items.length ? (
                    <Text style={styles.error}>
                      Showing reminders from the last successful check.
                    </Text>
                  ) : null}
                  <Pressable
                    onPress={refresh}
                    disabled={loading}
                    style={styles.link}
                    accessibilityRole="button"
                    accessibilityLabel="Retry reminder checks"
                  >
                    <Text style={styles.linkText}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}
              {loading && !items.length ? (
                <ActivityIndicator
                  color={colors.primary}
                  accessibilityLabel="Checking reminders"
                />
              ) : null}
              {items.map(item => {
                const Icon = CARD_ICONS[item.icon];
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => open(item)}
                    style={[styles.card, !item.read && styles.cardUnread]}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.read ? '' : 'New. '}${
                      item.title
                    }. ${item.message}${
                      item.receivedAt ? `. ${timeAgo(item.receivedAt)}` : ''
                    }`}
                  >
                    {Icon ? (
                      <View
                        testID="card-icon"
                        style={[
                          styles.cardIcon,
                          { backgroundColor: iconTone(Icon).soft },
                        ]}
                        importantForAccessibility="no-hide-descendants"
                        accessibilityElementsHidden
                      >
                        <DuotoneIcon icon={Icon} size={22} />
                      </View>
                    ) : null}
                    <View style={styles.cardBody}>
                      <View style={styles.cardHeading}>
                        <Text style={styles.cardTitle}>{item.title}</Text>
                        {!item.read ? (
                          <Text style={styles.new}>New</Text>
                        ) : null}
                      </View>
                      <Text style={styles.message}>{item.message}</Text>
                      {item.receivedAt ? (
                        <Text style={styles.time}>
                          {timeAgo(item.receivedAt)}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
              {!loading && !errors.length && !items.length ? (
                <Text style={styles.empty}>No new notifications.</Text>
              ) : null}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.scrim,
  },
  panel: {
    flexShrink: 1,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { ...typography.heading, color: colors.heading, flex: 1 },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { ...typography.label, color: colors.primary },
  errors: { gap: spacing.xs },
  error: { ...typography.body, color: colors.error },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    // The panel itself has none: over the scrim it would barely show.
    ...shadows.card,
  },
  cardUnread: { backgroundColor: colors.primarySoft },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: spacing.xs },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardTitle: { ...typography.label, color: colors.heading, flex: 1 },
  new: { ...typography.caption, color: colors.primary },
  message: { ...typography.body, color: colors.text },
  time: { ...typography.caption, color: colors.textSecondary },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
