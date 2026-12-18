import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { MapPin, Users } from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import { getRegistrationOptions } from '../../../api/optionsApi';
import { updatePersonalProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppChipGroup from '../../../components/AppChipGroup';
import AppDateInput from '../../../components/AppDateInput';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import FieldError from '../../../components/FieldError';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { useAuth } from '../../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../../theme';
import { dobLimits, ownMaritalStatuses } from '../../auth/signup/signupForm';
import {
  BLOOD_GROUPS,
  HOURS,
  PERIODS,
  childrenEditable,
  firstFieldErrors,
  heightChoices,
  minuteChoices,
  personalForm,
  personalPayload,
  validatePersonal,
  withCurrent,
  withMaritalStatus,
} from './editProfileForm';

// Personal Details: the old app's form awaiting redesign. Loads the
// profile (getCurrentMember, read only) and the option lists
// (options/registration) together, with one Retry if either fails. Gender
// is shown but cannot change here. Birth date (ages 18–75) and time (hour,
// minute, AM/PM) are sent together; children can be set unless Never
// Married (which sets them to 0). Save sends only what changed
// (personalPayload) to PUT profile/personal, shows the API's message and
// goes back; with no changes it says so.
export default function EditPersonalScreen() {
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
  const limits = useMemo(() => dobLimits(), []);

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
      const values = personalForm(member);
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

  const setBirth = key => value => {
    setForm(current => ({ ...current, [key]: value }));
    clear(key === 'birth_date' ? 'birth_date_time' : 'birth_time');
  };

  const save = async () => {
    if (saving || !form) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    const errors = validatePersonal(form, original);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    const payload = personalPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updatePersonalProfile(payload);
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

  const canSetChildren = childrenEditable(form.marital_status);

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Personal Details
      </Text>
      <Text style={styles.muted}>
        Birth details, height and marital status.
      </Text>

      <View style={styles.card}>
        <View style={styles.readonly}>
          <Text style={styles.caption}>Gender</Text>
          <Text style={styles.label}>{form.gender || '—'}</Text>
          <Text style={styles.caption}>
            Gender changes are not available in this form.
          </Text>
        </View>

        <AppDateInput
          label="Date of Birth"
          value={form.birth_date}
          onChange={setBirth('birth_date')}
          minimumDate={limits.minimumDate}
          maximumDate={limits.maximumDate}
          defaultDate={limits.defaultDate}
          error={fieldErrors.birth_date_time}
        />

        <Text style={styles.fieldLabel}>Time of Birth</Text>
        <View style={styles.row}>
          <AppSelect
            value={form.birth_hour}
            options={HOURS}
            placeholder="Hour"
            error={Boolean(fieldErrors.birth_time)}
            onChange={setBirth('birth_hour')}
            style={styles.third}
          />
          <AppSelect
            value={form.birth_minute}
            options={minuteChoices(original.birth_minute)}
            placeholder="Min"
            error={Boolean(fieldErrors.birth_time)}
            onChange={setBirth('birth_minute')}
            style={styles.third}
          />
          <AppSelect
            value={form.birth_period}
            options={PERIODS}
            placeholder="AM/PM"
            error={Boolean(fieldErrors.birth_time)}
            onChange={setBirth('birth_period')}
            style={styles.third}
          />
        </View>
        <FieldError message={fieldErrors.birth_time} style={styles.rowError} />

        <AppTextInput
          label="Place of Birth"
          icon={MapPin}
          value={form.birth_place}
          onChangeText={setField('birth_place')}
          autoCapitalize="words"
          maxLength={255}
          editable={!saving}
          error={fieldErrors.birth_place}
        />
        <AppSelect
          label="Height"
          value={form.height}
          options={heightChoices(options.heights || [], original.height)}
          onChange={setField('height')}
          error={fieldErrors.height}
        />
        <AppSelect
          label="Marital Status"
          value={form.marital_status}
          options={withCurrent(
            ownMaritalStatuses(options.marital_statuses),
            original.marital_status,
          )}
          onChange={value => {
            setForm(current => withMaritalStatus(current, value));
            clear('marital_status', 'no_of_child');
          }}
          error={fieldErrors.marital_status}
        />
        <AppTextInput
          label="Number of Children"
          icon={Users}
          value={form.no_of_child}
          onChangeText={value =>
            setField('no_of_child')(value.replace(/\D/g, '').slice(0, 2))
          }
          keyboardType="number-pad"
          maxLength={2}
          editable={canSetChildren && !saving}
          placeholder={canSetChildren ? '0' : 'Not applicable'}
          error={fieldErrors.no_of_child}
        />
        <AppChipGroup
          label="Blood Group"
          value={form.blood_group}
          options={withCurrent(BLOOD_GROUPS, original.blood_group)}
          onChange={setField('blood_group')}
          error={fieldErrors.blood_group}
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
  fieldLabel: {
    ...typography.label,
    color: colors.text,
    marginBottom: spacing.xs,
  },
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
  row: { flexDirection: 'row', gap: spacing.sm },
  third: { flex: 1, marginBottom: spacing.sm },
  rowError: { marginTop: -spacing.xs, marginBottom: spacing.sm },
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
