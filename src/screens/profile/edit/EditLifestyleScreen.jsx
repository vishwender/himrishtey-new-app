import React, { useEffect, useRef, useState } from 'react';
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

import { updateLifestyleProfile } from '../../../api/profileApi';
import AppChipGroup from '../../../components/AppChipGroup';
import AppTextInput from '../../../components/AppTextInput';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { useStoreMember } from '../../../query/useCurrentMember';
import { colors, spacing, typography } from '../../../theme';
import {
  DIETS,
  YES_NO,
  firstFieldErrors,
  lifestyleForm,
  lifestylePayload,
  validateLifestyle,
  withCurrent,
} from './editProfileForm';
import SaveChangesButton from './SaveChangesButton';
import useEditProfileLoad from './useEditProfileLoad';

// Lifestyle & About Me: the old app's form awaiting redesign (also opened
// by My Profile's About Me pencil). Loads the profile once
// (useEditProfileLoad: the shared profile, read only). About me is text; diet is a fixed list
// (the API has none; a stored value outside it is kept); drinking and
// smoking are Yes or No; disability is No, or Yes with a description
// (saved as 'No' or the description, as the admin panel does). Save sends only what changed
// (lifestylePayload) to PUT profile/lifestyle, shows the API's message and
// goes back.
export default function EditLifestyleScreen() {
  const storeMember = useStoreMember();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);

  // The profile (and lists), read afresh unless just read; once.
  const { loadError, retry: load } = useEditProfileLoad(
    member => {
      const values = lifestyleForm(member);
      setOriginal(values);
      setForm(values);
    },
    { fallback: 'Unable to load your details.' },
  );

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
    if (saving || !form) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    const errors = validateLifestyle(form, original);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    const payload = lifestylePayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateLifestyleProfile(payload);
      // Even if this screen has closed: the save happened.
      storeMember(result.member);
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

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Lifestyle & About Me
      </Text>
      <Text style={styles.muted}>Your introduction, diet and habits.</Text>

      <View style={styles.card}>
        <AppTextInput
          label="About Me"
          value={form.about_me}
          onChangeText={setField('about_me')}
          placeholder="Your personality, interests and hobbies"
          maxLength={3000}
          multiline
          textAlignVertical="top"
          editable={!saving}
          error={fieldErrors.about_me}
        />
        <AppChipGroup
          label="Diet"
          value={form.diet}
          options={withCurrent(DIETS, original.diet)}
          onChange={setField('diet')}
          error={fieldErrors.diet}
        />
        <AppChipGroup
          label="Do You Drink?"
          value={form.is_drinking}
          options={withCurrent(YES_NO, original.is_drinking)}
          onChange={setField('is_drinking')}
          error={fieldErrors.is_drinking}
        />
        <AppChipGroup
          label="Do You Smoke?"
          value={form.is_smoking}
          options={withCurrent(YES_NO, original.is_smoking)}
          onChange={setField('is_smoking')}
          error={fieldErrors.is_smoking}
        />
        <AppChipGroup
          label="Any Disability?"
          value={form.has_disability}
          options={YES_NO}
          onChange={value => {
            setField('has_disability')(value);
            setFieldErrors(current => {
              const next = { ...current };
              delete next.any_disability;
              return next;
            });
          }}
          error={
            form.has_disability === 'Yes'
              ? undefined
              : fieldErrors.any_disability
          }
        />
        {form.has_disability === 'Yes' ? (
          <AppTextInput
            label="Describe the Disability"
            value={form.any_disability}
            onChangeText={setField('any_disability')}
            placeholder="For example, low vision"
            maxLength={1000}
            multiline
            textAlignVertical="top"
            editable={!saving}
            error={fieldErrors.any_disability}
          />
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <SaveChangesButton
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
