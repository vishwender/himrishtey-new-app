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
import { Briefcase, GraduationCap } from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import { getRegistrationOptions } from '../../../api/optionsApi';
import { updateEducationCareerProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import SectionTitle from '../../../components/profile/SectionTitle';
import { useAuth } from '../../../context/AuthContext';
import { colors, spacing, typography } from '../../../theme';
import {
  careerForm,
  careerPayload,
  firstFieldErrors,
  withCurrent,
} from './editProfileForm';

// Education & Career: the old app's form awaiting redesign. Loads the
// profile (getCurrentMember, read only) and the option lists
// (options/registration) together, with one Retry if either fails.
// Education, employed in, occupation and annual income come from the API's
// lists (sent back exactly as stored); the rest is text, capped at the
// API's limits. Save sends only what changed (careerPayload) to
// PUT profile/education-career, shows the API's message and goes back;
// with no changes it says so.
export default function EditEducationCareerScreen() {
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
      const values = careerForm(member);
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
    const payload = careerPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateEducationCareerProfile(payload);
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

  const text = (key, label, maxLength, multiline = false) => (
    <AppTextInput
      label={label}
      value={form[key]}
      onChangeText={setField(key)}
      maxLength={maxLength}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      autoCapitalize={multiline ? 'sentences' : 'words'}
      editable={!saving}
      error={fieldErrors[key]}
    />
  );
  const select = (key, label, optionsKey) => (
    <AppSelect
      label={label}
      value={form[key]}
      options={withCurrent(options[optionsKey] || [], original[key])}
      onChange={setField(key)}
      error={fieldErrors[key]}
    />
  );

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Education & Career
      </Text>
      <Text style={styles.muted}>Qualifications, occupation and income.</Text>

      <View style={styles.card}>
        <SectionTitle
          title="Education"
          icon={GraduationCap}
          style={styles.cardTitle}
        />
        {select('education', 'Highest Qualification', 'educations')}
        {text('any_other_qualifications', 'Other Qualifications', 2000)}
        {text('about_my_education', 'About My Education', 3000, true)}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="Career"
          icon={Briefcase}
          style={styles.cardTitle}
        />
        {select('employed_in', 'Employed In', 'employed_in')}
        {select('occupation', 'Occupation', 'occupations')}
        {text('designation', 'Designation', 255)}
        {text('organization_name', 'Organization Name', 255)}
        {text('job_location', 'Job Location', 255)}
        {select('annual_income', 'Annual Income', 'annual_incomes')}
        {text('about_my_career', 'About My Career', 3000, true)}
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
  cardTitle: { marginBottom: spacing.md },
  button: { marginTop: spacing.sm },
});
