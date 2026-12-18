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

import { getCurrentMember } from '../../../api/authApi';
import { getRegistrationOptions } from '../../../api/optionsApi';
import { updateReligionProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppChipGroup from '../../../components/AppChipGroup';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { useAuth } from '../../../context/AuthContext';
import { colors, spacing, typography } from '../../../theme';
import {
  casteChoices,
  firstFieldErrors,
  religionForm,
  religionPayload,
  withCurrent,
  withReligion,
} from './editProfileForm';

// Religion & Community: the old app's form awaiting redesign. Loads the
// profile (getCurrentMember, read only) and the option lists
// (options/registration) together, with one Retry if either fails.
// Religion, mother tongue, caste (for the chosen religion, as in sign-up)
// and manglik come from the API's lists; sub-caste and gotra are text.
// Changing the religion clears a caste it does not offer. Save sends only
// what changed (religionPayload) to PUT profile/religion, shows the API's
// message and goes back; with no changes it says so.
export default function EditReligionScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [options, setOptions] = useState(null);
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
      const values = religionForm(member);
      setOriginal(values);
      setForm(values);
      setOptions(lists || {});
    } catch (err) {
      if (mounted.current) {
        setLoadError(err?.message || 'Unable to load your details.');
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

  const clear = (...keys) =>
    setFieldErrors(current => {
      const next = { ...current };
      keys.forEach(key => delete next[key]);
      return next;
    });

  const setField = key => value => {
    setForm(current => ({ ...current, [key]: value }));
    clear(key);
  };

  const save = async () => {
    if (saving || !form) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    setFieldErrors({});
    const payload = religionPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateReligionProfile(payload);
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

  if (!form || !options) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.error}>{loadError}</Text>
            <Pressable
              onPress={load}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your details"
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

  const castes = casteChoices(options.castes || [], form.religion, original);

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Religion & Community
      </Text>
      <Text style={styles.muted}>Religion, caste and mother tongue.</Text>

      <View style={styles.card}>
        <AppSelect
          label="Religion"
          value={form.religion}
          options={withCurrent(options.religions || [], original.religion)}
          onChange={value => {
            setForm(current =>
              withReligion(current, value, options.castes || [], original),
            );
            clear('religion', 'cast');
          }}
          error={fieldErrors.religion}
        />
        <AppSelect
          label="Caste"
          value={form.cast}
          options={castes}
          disabled={!form.religion}
          placeholder={form.religion ? 'Select' : 'Choose a religion first'}
          onChange={setField('cast')}
          error={fieldErrors.cast}
        />
        <AppTextInput
          label="Sub-Caste"
          value={form.sub_cast}
          onChangeText={setField('sub_cast')}
          placeholder="Enter your sub-caste"
          autoCapitalize="words"
          maxLength={100}
          editable={!saving}
          error={fieldErrors.sub_cast}
        />
        <AppTextInput
          label="Gotra"
          value={form.gotra}
          onChangeText={setField('gotra')}
          placeholder="Enter your gotra"
          autoCapitalize="words"
          maxLength={100}
          editable={!saving}
          error={fieldErrors.gotra}
        />
        <AppSelect
          label="Mother Tongue"
          value={form.mother_tongue}
          options={withCurrent(
            options.mother_tongues || [],
            original.mother_tongue,
          )}
          onChange={setField('mother_tongue')}
          error={fieldErrors.mother_tongue}
        />
        <AppChipGroup
          label="Manglik"
          value={form.manglik}
          options={withCurrent(options.manglik || [], original.manglik)}
          onChange={setField('manglik')}
          error={fieldErrors.manglik}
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
  link: { ...typography.label, color: colors.primary },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { minHeight: 44, justifyContent: 'center' },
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
