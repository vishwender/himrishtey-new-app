import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Circle, CircleCheck, Eye, EyeOff } from 'lucide-react-native';

import { getProfileVisibility, setProfileHidden } from '../../api/accountApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import {
  colors,
  iconColor,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { visibilityStatus } from './profileVisibility';

const OPTIONS = [
  {
    hidden: false,
    icon: Eye,
    title: 'Profile Visible',
    detail: 'Other members can find your profile in search and matches.',
  },
  {
    hidden: true,
    icon: EyeOff,
    title: 'Hide My Profile',
    detail: 'Pause your profile until you choose to show it again.',
  },
];

// Profile Visibility: the old app's structure awaiting redesign. Loads
// GET profile/visibility on focus (spinner, or the error with Retry), shows
// the status (visibilityStatus) and two options; choosing the other one
// asks first, then PUT profile/visibility and shows the API's message. A
// failed save keeps the last state and shows its message. The profile does
// not carry this setting, so the session's `user` is not touched.
export default function ProfileVisibilityScreen() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const version = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoadError('');
    try {
      const result = await getProfileVisibility();
      if (current === version.current) {
        setData(result);
      }
    } catch (err) {
      if (current === version.current) {
        setLoadError(err?.message || 'Unable to load your visibility.');
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        version.current += 1;
      };
    }, [load]),
  );

  const save = async hidden => {
    if (saving) {
      return;
    }
    setSaving(true);
    setError('');
    // A load still running would overwrite the saved state.
    version.current += 1;
    try {
      const result = await setProfileHidden(hidden);
      if (!mounted.current) {
        return;
      }
      if (result.visibility) {
        setData(result.visibility);
      }
      Alert.alert(
        'Profile visibility updated',
        result.message ||
          (hidden ? 'Your profile is hidden.' : 'Your profile is visible.'),
      );
    } catch (err) {
      if (mounted.current) {
        setError(
          err?.message || 'Unable to update your visibility. Please try again.',
        );
      }
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  const choose = hidden => {
    if (saving || Boolean(data?.is_hidden) === hidden) {
      return;
    }
    Alert.alert(
      hidden ? 'Hide profile?' : 'Show profile?',
      hidden
        ? 'Your profile will be hidden from search and matches until you show it again.'
        : 'Your profile will be visible to other members again, as long as your account is active.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: hidden ? 'Hide Profile' : 'Show Profile',
          onPress: () => save(hidden),
        },
      ],
    );
  };

  if (!data) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.error}>{loadError}</Text>
            <AppButton title="Retry" onPress={load} style={styles.retry} />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.muted}>Loading your visibility...</Text>
          </>
        )}
      </Screen>
    );
  }

  const status = visibilityStatus(data);
  const hidden = Boolean(data.is_hidden);

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Profile Visibility
      </Text>
      <Text style={styles.muted}>
        Choose whether other members can find your profile.
      </Text>

      <View style={styles.card} accessibilityLiveRegion="polite">
        <Text style={styles.caption}>Current status</Text>
        <Text
          style={[
            styles.status,
            status.key === 'visible' ? styles.visible : styles.notVisible,
          ]}
        >
          {status.label}
        </Text>
        <Text style={styles.body}>{status.detail}</Text>
      </View>

      <View style={styles.options} accessibilityRole="radiogroup">
        {OPTIONS.map(option => {
          const selected = option.hidden === hidden;
          const Icon = option.icon;
          const Mark = selected ? CircleCheck : Circle;
          return (
            <Pressable
              key={option.title}
              onPress={() => choose(option.hidden)}
              disabled={saving}
              accessibilityRole="radio"
              accessibilityLabel={option.title}
              accessibilityHint={option.detail}
              accessibilityState={{
                selected,
                checked: selected,
                disabled: saving,
              }}
              style={({ pressed }) => [
                styles.option,
                selected && styles.optionSelected,
                pressed && !selected && styles.optionPressed,
              ]}
            >
              <View style={styles.optionIcon}>
                <Icon size={22} color={iconColor(Icon)} />
              </View>
              <View style={styles.fill}>
                <Text style={styles.optionTitle}>{option.title}</Text>
                <Text style={styles.caption}>{option.detail}</Text>
              </View>
              <Mark
                size={22}
                color={selected ? colors.primary : colors.textSecondary}
              />
            </Pressable>
          );
        })}
      </View>

      {saving ? (
        <ActivityIndicator color={colors.primary} style={styles.saving} />
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <View style={styles.note}>
        <Text style={styles.noteTitle}>Good to know</Text>
        <Text style={styles.body}>
          Hiding your profile does not delete your account or your interests.
          You can show it again at any time.
        </Text>
      </View>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  fill: { flex: 1 },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  body: { ...typography.body, color: colors.text },
  caption: { ...typography.caption, color: colors.textSecondary },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { alignSelf: 'stretch', marginHorizontal: spacing.xl },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  status: {
    ...typography.heading,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  visible: { color: colors.success },
  notVisible: { color: colors.error },
  options: { gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  optionSelected: { borderColor: colors.primary },
  optionPressed: { backgroundColor: colors.primarySoft },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  optionTitle: { ...typography.label, color: colors.heading },
  saving: { marginTop: spacing.md },
  note: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  noteTitle: {
    ...typography.label,
    color: colors.heading,
    marginBottom: spacing.xs,
  },
});
