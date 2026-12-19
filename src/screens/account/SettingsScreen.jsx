import React, { useState } from 'react';
import {
  Alert,
  Animated,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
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
  Share2,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react-native';

import Screen from '../../components/Screen';
import AccountRow, {
  ROW_OPEN_DELAY,
} from '../../components/account/AccountRow';
import RateAppSheet from '../../components/account/RateAppSheet';
import useTapAnimation from '../../components/tapMotion';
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
  wallet: Wallet,
  calendarClock: CalendarClock,
  bell: BellRing,
};

// Settings, from the header photo menu and the Account tab's Settings row:
// account screens (verification, password, visibility), the reminder
// switches (saved on the phone through NotificationContext), Rate the App
// (RateAppSheet → rate-us), Share the App (the Play Store link), About
// (version and policy pages). Delete Account ends the Account section; Log
// out is on the Account tab. Sections come from SETTINGS_SECTIONS.
export default function SettingsScreen() {
  const navigation = useNavigation();
  const { prefs, setReminderEnabled } = useNotifications();
  const push = usePushNotifications();
  const [rating, setRating] = useState(false);
  const version = versionLabel(
    DeviceInfo.getVersion(),
    DeviceInfo.getBuildNumber(),
  );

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
              <SwitchRow
                key={item.key}
                item={item}
                state={switchState(item)}
                divided={index > 0}
                onChange={value => toggle(item.key, value)}
              />
            ))}
            {(section.rows || []).map((row, index) => (
              <View
                key={row.key}
                style={index || section.about ? styles.divided : null}
              >
                <AccountRow
                  icon={ICONS[row.icon]}
                  iconAnimation={SETTINGS_SHAKE}
                  pressDelay={ROW_OPEN_DELAY}
                  title={row.title}
                  subtitle={row.subtitle}
                  danger={row.danger}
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
// Settings' rows and switches shake their icon harder than the Account
// tab's and Edit Profile's rows (tapMotion's shakeStrong).
const SETTINGS_SHAKE = 'shakeStrong';

// One switch row (a reminder or push notifications): its icon shakes when
// the switch is flipped (SETTINGS_SHAKE; the switch changes at once).
function SwitchRow({ item, state, divided, onChange }) {
  const tap = useTapAnimation(SETTINGS_SHAKE);
  const Icon = ICONS[item.icon];
  return (
    <View style={[styles.switchRow, divided ? styles.divided : null]}>
      {Icon ? (
        <View
          style={[styles.iconBox, { backgroundColor: iconTone(Icon).soft }]}
        >
          <Animated.View style={tap.style}>
            <Icon size={22} color={iconColor(Icon)} />
          </Animated.View>
        </View>
      ) : null}
      <View style={styles.fill}>
        <Text style={styles.label}>{item.title}</Text>
        <Text style={styles.caption}>{state.subtitle}</Text>
      </View>
      <Switch
        value={state.on}
        disabled={state.disabled}
        onValueChange={value => {
          tap.play();
          onChange(value);
        }}
        trackColor={{
          false: colors.border,
          true: colors.primarySoft,
        }}
        thumbColor={state.on ? colors.primary : colors.surfaceSoft}
        accessibilityLabel={item.title}
        accessibilityHint={state.subtitle}
      />
    </View>
  );
}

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
