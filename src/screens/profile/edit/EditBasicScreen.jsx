import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Mail, MessageCircle, Phone, User } from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import { getRegistrationOptions } from '../../../api/optionsApi';
import { updateBasicProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppChipGroup from '../../../components/AppChipGroup';
import AppTextInput from '../../../components/AppTextInput';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { useAuth } from '../../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../../theme';
import { display } from '../memberProfile';
import {
  basicForm,
  basicPayload,
  firstFieldErrors,
  validateBasic,
  withCurrent,
} from './editProfileForm';

// Basic Details: the old app's form awaiting redesign. Loads the profile
// with getCurrentMember once (read only) and the option lists, then edits
// profile created for (the API's list; it counts towards profile
// completion), name, email and numbers; the profile ID is shown but cannot
// change. Save sends
// PUT profile/basic (basicPayload: email and mobile only when changed),
// shows the API's message and goes back. Errors about a field go under it.
export default function EditBasicScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [profileId, setProfileId] = useState('');
  const [createdForOptions, setCreatedForOptions] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const memberId = user?.id;

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [member, lists] = await Promise.all([
        getCurrentMember(),
        getRegistrationOptions(),
      ]);
      if (!mounted.current) {
        return;
      }
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      setCreatedForOptions(lists?.profile_created_for || []);
      const values = basicForm(member);
      setOriginal(values);
      setForm(values);
      setProfileId(display(member.profile_id));
    } catch (err) {
      if (mounted.current) {
        setLoadError(err?.message || 'Unable to load your profile.');
      }
    }
  }, [memberId]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const setField = key => value => {
    setForm(current => ({ ...current, [key]: value }));
    setFieldErrors(current => ({ ...current, [key]: '' }));
  };

  const save = async () => {
    if (saving || !form) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    const errors = validateBasic(form, original);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    setSaving(true);
    try {
      const result = await updateBasicProfile(basicPayload(form, original));
      // Even if this screen has closed: the save happened.
      updateUser(result.member);
      if (!mounted.current) {
        return;
      }
      Alert.alert('Profile updated', result.message, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      if (!mounted.current) {
        return;
      }
      const apiErrors = firstFieldErrors(err?.fieldErrors);
      setFieldErrors(apiErrors);
      setError(
        Object.keys(apiErrors).length
          ? ''
          : err?.message || 'Unable to save your details. Please try again.',
      );
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  if (!form) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.error}>{loadError}</Text>
            <Pressable
              onPress={load}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your profile"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.muted}>Loading your details...</Text>
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Basic Details
      </Text>
      <Text style={styles.muted}>
        Keep your basic profile information up to date.
      </Text>

      <View style={styles.card}>
        <View style={styles.readonly}>
          <Text style={styles.caption}>Profile ID</Text>
          <Text style={styles.label}>{profileId || '—'}</Text>
          <Text style={styles.caption}>Your Profile ID cannot be changed.</Text>
        </View>

        <AppChipGroup
          label="Profile Created For"
          value={form.profile_created_for}
          options={withCurrent(createdForOptions, original.profile_created_for)}
          onChange={setField('profile_created_for')}
          error={fieldErrors.profile_created_for}
        />
        <AppTextInput
          label="Full Name"
          icon={User}
          value={form.full_name}
          onChangeText={setField('full_name')}
          autoCapitalize="words"
          maxLength={255}
          editable={!saving}
          error={fieldErrors.full_name}
        />
        <AppTextInput
          label="Email"
          icon={Mail}
          value={form.email}
          onChangeText={setField('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          maxLength={255}
          editable={!saving}
          error={fieldErrors.email}
        />
        <AppTextInput
          label="Mobile Number"
          icon={Phone}
          value={form.mobile_number}
          onChangeText={setField('mobile_number')}
          keyboardType="phone-pad"
          maxLength={30}
          editable={!saving}
          error={fieldErrors.mobile_number}
        />
        <AppTextInput
          label="Alternate Number"
          icon={Phone}
          value={form.alternate_number}
          onChangeText={setField('alternate_number')}
          keyboardType="phone-pad"
          maxLength={30}
          placeholder="Optional"
          editable={!saving}
          error={fieldErrors.alternate_number}
        />
        <AppTextInput
          label="WhatsApp Number"
          icon={MessageCircle}
          value={form.whatsapp_number}
          onChangeText={setField('whatsapp_number')}
          keyboardType="phone-pad"
          maxLength={30}
          placeholder="Optional"
          editable={!saving}
          error={fieldErrors.whatsapp_number}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <AppButton
        title="Save Changes"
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  caption: { ...typography.caption, color: colors.textSecondary },
  label: { ...typography.label, color: colors.text, marginVertical: 2 },
  link: { ...typography.label, color: colors.primary },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { minHeight: 44, justifyContent: 'center' },
  readonly: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
  },
  // The fields sit in cards (cardStyle, with its shadow). The cards' own gap
  // is dropped: each field already has its margin.
  card: {
    ...cardStyle,
    gap: 0,
    paddingBottom: spacing.xs,
    marginBottom: spacing.md,
  },
  button: { marginTop: spacing.sm },
});
