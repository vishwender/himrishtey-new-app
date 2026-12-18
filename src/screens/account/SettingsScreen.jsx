import React, { useState } from 'react';
import { Alert, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import DeviceInfo from 'react-native-device-info';
import {
  BadgeCheck,
  BellRing,
  CalendarClock,
  Eye,
  FileText,
  Info,
  Lock,
  LogOut,
  Share2,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react-native';

import Screen from '../../components/Screen';
import AccountRow from '../../components/account/AccountRow';
import RateAppSheet from '../../components/account/RateAppSheet';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { usePushNotifications } from '../../context/PushNotificationContext';
import {
  colors,
  iconColor,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import {
  SETTINGS_SECTIONS,
  shareAppMessage,
  versionLabel,
} from './settingsView';

const ICONS = {
  verified: BadgeCheck,
  lock: Lock,
  eye: Eye,
  star: Star,
  share: Share2,
  file: FileText,
  shield: Shield,
  child: ShieldCheck,
  delete: Trash2,
  logout: LogOut,
  wallet: Wallet,
  calendarClock: CalendarClock,
  bell: BellRing,
};

// Settings, from the header photo menu and the Account tab's Settings row:
// account screens (verification, password, visibility), the reminder
// switches (saved on the phone through NotificationContext), Rate the App
// (RateAppSheet → rate-us), Share the App (the Play Store link), About
// (version and policy pages) and Account Actions (Delete Account, Log out,
// which asks first). Sections come from SETTINGS_SECTIONS.
export default function SettingsScreen() {
  const navigation = useNavigation();
  const { signOut } = useAuth();
  const { prefs, setReminderEnabled } = useNotifications();
  const push = usePushNotifications();
  const [rating, setRating] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const version = versionLabel(
    DeviceInfo.getVersion(),
    DeviceInfo.getBuildNumber(),
  );

  const confirmLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await signOut();
          } catch {
            setLoggingOut(false);
            Alert.alert('Unable to log out', 'Please try again.');
          }
        },
      },
    ]);
  };

  const shareApp = async () => {
    try {
      await Share.share({ message: shareAppMessage() });
    } catch {
      Alert.alert('Unable to share', 'Please try again.');
    }
  };

  // A switch's state: push notifications, or one of the reminders.
  const switchState = item =>
    item.key === 'push'
      ? {
          on: push.available && push.enabled,
          disabled: !push.available,
          subtitle: push.available ? item.subtitle : item.unavailable,
        }
      : {
          on: prefs?.[item.key] !== false,
          disabled: false,
          subtitle: item.subtitle,
        };

  const toggle = async (key, enabled) => {
    if (key === 'push') {
      try {
        await push.setEnabled(enabled);
      } catch {
        Alert.alert(
          'Setting not saved',
          'Push notifications could not be changed. Please try again.',
        );
      }
      return;
    }
    try {
      await setReminderEnabled(key, enabled);
    } catch {
      Alert.alert(
        'Setting not saved',
        'This choice could not be saved on your phone and may reset when the app restarts.',
      );
    }
  };

  const pressRow = row => {
    if (row.route) {
      navigation.navigate(row.route);
    } else if (row.page) {
      navigation.navigate('Information', { page: row.page });
    } else if (row.action === 'rate') {
      setRating(true);
    } else if (row.action === 'share') {
      shareApp();
    } else if (row.action === 'logout') {
      confirmLogout();
    }
  };

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Settings
      </Text>
      <Text style={styles.muted}>
        Manage your account, reminders and the app.
      </Text>

      {SETTINGS_SECTIONS.map(section => (
        <View key={section.title}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {section.title}
          </Text>
          <View style={styles.card}>
            {section.about ? (
              <View style={styles.version}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: iconTone(Info).soft },
                  ]}
                >
                  <Info size={22} color={iconColor(Info)} />
                </View>
                <Text style={styles.versionText} selectable>
                  {version}
                </Text>
              </View>
            ) : null}
            {(section.switches || []).map((item, index) => (
              <View
                key={item.key}
                style={[styles.switchRow, index ? styles.divided : null]}
              >
                {ICONS[item.icon] ? (
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: iconTone(ICONS[item.icon]).soft },
                    ]}
                  >
                    {React.createElement(ICONS[item.icon], {
                      size: 22,
                      color: iconColor(ICONS[item.icon]),
                    })}
                  </View>
                ) : null}
                <View style={styles.fill}>
                  <Text style={styles.label}>{item.title}</Text>
                  <Text style={styles.caption}>
                    {switchState(item).subtitle}
                  </Text>
                </View>
                <Switch
                  value={switchState(item).on}
                  disabled={switchState(item).disabled}
                  onValueChange={value => toggle(item.key, value)}
                  trackColor={{
                    false: colors.border,
                    true: colors.primarySoft,
                  }}
                  thumbColor={
                    switchState(item).on ? colors.primary : colors.surfaceSoft
                  }
                  accessibilityLabel={item.title}
                  accessibilityHint={switchState(item).subtitle}
                />
              </View>
            ))}
            {(section.rows || []).map((row, index) => (
              <View
                key={row.key}
                style={index || section.about ? styles.divided : null}
              >
                <AccountRow
                  icon={ICONS[row.icon]}
                  title={row.title}
                  subtitle={row.subtitle}
                  danger={row.danger}
                  loading={row.action === 'logout' && loggingOut}
                  onPress={() => pressRow(row)}
                />
              </View>
            ))}
          </View>
        </View>
      ))}

      {rating ? <RateAppSheet onClose={() => setRating(false)} /> : null}
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  fill: { flex: 1 },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  // Side padding as on the Account tab's cards, so rows clear the border.
  card: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
  },
  label: { ...typography.label, color: colors.heading },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  version: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
  },
  // The same tinted square as AccountRow's icons.
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  versionText: { ...typography.body, color: colors.text },
});
