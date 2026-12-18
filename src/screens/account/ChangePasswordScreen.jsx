import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { KeyRound, Lock } from 'lucide-react-native';

import { changePassword } from '../../api/accountApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { cardStyle } from '../../components/profile/ProfileSectionCard';
import { colors, spacing, typography } from '../../theme';
import { MIN_PASSWORD_LENGTH } from '../auth/signup/signupForm';
import { firstFieldErrors } from '../profile/edit/editProfileForm';
import { EMPTY_PASSWORDS, validatePasswordChange } from './changePassword';

// Change Password: the old app's structure awaiting redesign. Current, new
// and confirm fields, checked in the app (validatePasswordChange), then
// PUT change-password. Errors go under their field: the API's field errors,
// and a 422 without any (the wrong current password) under Current
// Password. On success the fields clear, the API's message is shown and OK
// goes back. Other sessions stay signed in. The three fields sit in one
// card (cardStyle, with its shadow), the button below it.
export default function ChangePasswordScreen() {
  const navigation = useNavigation();
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setField = key => value => {
    setForm(current => ({ ...current, [key]: value }));
    setFieldErrors(current => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const save = async () => {
    if (saving) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    const errors = validatePasswordChange(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    setSaving(true);
    try {
      const message = await changePassword(form);
      if (!mounted.current) {
        return;
      }
      setForm(EMPTY_PASSWORDS);
      Alert.alert(
        'Password changed',
        message || 'Your password has been changed.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (err) {
      if (!mounted.current) {
        return;
      }
      const apiErrors = firstFieldErrors(err?.fieldErrors);
      if (Object.keys(apiErrors).length) {
        setFieldErrors(apiErrors);
      } else if (err?.status === 422) {
        setFieldErrors({
          current_password: err.message || 'Current password is incorrect.',
        });
      } else {
        setError(
          err?.message || 'Unable to change your password. Please try again.',
        );
      }
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Change Password
      </Text>
      <Text style={styles.muted}>
        Update your password to keep your account secure.
      </Text>

      <View style={styles.card}>
        <AppTextInput
          label="Current Password"
          placeholder="Enter your current password"
          icon={KeyRound}
          value={form.current_password}
          onChangeText={setField('current_password')}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          editable={!saving}
          error={fieldErrors.current_password}
        />
        <AppTextInput
          label="New Password"
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          icon={Lock}
          value={form.new_password}
          onChangeText={setField('new_password')}
          secureTextEntry
          textContentType="newPassword"
          autoComplete="new-password"
          editable={!saving}
          error={fieldErrors.new_password}
        />
        <AppTextInput
          label="Confirm New Password"
          placeholder="Re-enter your new password"
          icon={Lock}
          value={form.new_password_confirmation}
          onChangeText={setField('new_password_confirmation')}
          secureTextEntry
          textContentType="newPassword"
          editable={!saving}
          error={fieldErrors.new_password_confirmation}
          onSubmitEditing={save}
        />
      </View>

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <AppButton
        title="Change Password"
        onPress={save}
        loading={saving}
        style={styles.button}
      />
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  // The card's own gap is dropped: each field already has its margin.
  card: {
    ...cardStyle,
    gap: 0,
    paddingBottom: spacing.xs,
    marginBottom: spacing.md,
  },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  button: { marginTop: spacing.sm },
});
