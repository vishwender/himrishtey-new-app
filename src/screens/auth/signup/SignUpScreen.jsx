import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RefreshCw } from 'lucide-react-native';

import { getRegistrationOptions } from '../../../api/optionsApi';
import {
  registerAccount,
  submitRegistrationPhoto,
  submitRegistrationStep,
} from '../../../api/registrationApi';
import AppButton from '../../../components/AppButton';
import BorderBand from '../../../components/BorderBand';
import Screen from '../../../components/Screen';
import TopiLoader from '../../../components/TopiLoader';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { colors, radius, spacing, typography } from '../../../theme';
import PhotoStep from './PhotoStep';
import { logEvent } from '../../../services/analytics';
import { initialForm, stepPayload, validateStep } from './signupForm';
import {
  AccountStep,
  CareerStep,
  DetailsStep,
  FamilyStep,
} from './SignUpSteps';

const STEPS = [
  {
    title: 'Create your account',
    subtitle: 'Basic details for the profile.',
    Component: AccountStep,
  },
  {
    title: 'Birth and location',
    subtitle: 'Used for matching and horoscopes.',
    Component: DetailsStep,
  },
  {
    title: 'Education and career',
    subtitle: 'Helps families know you better.',
    Component: CareerStep,
  },
  {
    title: 'Family and religion',
    subtitle: 'Almost done.',
    Component: FamilyStep,
  },
  {
    title: 'Add a profile photo',
    subtitle: 'Optional. You can add or change it later from your profile.',
    Component: null, // PhotoStep, rendered with its own props
  },
];
const PHOTO_STEP = 5;
const DEFAULT_COUNTRY = 'India';

// The dates' parts share one error each: dob_day -> dob, birth_hour ->
// birth_time. Other fields' errors are under their own name.
const errorKey = field =>
  field.startsWith('dob_')
    ? 'dob'
    : field.startsWith('birth_')
    ? 'birth_time'
    : field;

// The 5 API steps. Step 1 creates the member and returns a registration
// token for steps 2-5. The photo (step 5) is optional: skipping still calls
// the step to complete registration. Registration does not log in.
export default function SignUpScreen({ navigation }) {
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState('');
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [account, setAccount] = useState(null); // {memberId, profileId, token}
  const [done, setDone] = useState(false);
  const [photo, setPhoto] = useState(null); // picker asset {uri, type, fileName}

  const set = useCallback((field, value) => {
    setForm(f => ({ ...f, [field]: value }));
    const key = errorKey(field);
    setErrors(e => (e[key] ? { ...e, [key]: undefined } : e));
  }, []);

  const loadOptions = useCallback(async () => {
    setOptionsError('');
    try {
      const data = await getRegistrationOptions();
      setOptions(data);
      const india = data.countries?.find(c => c.name === DEFAULT_COUNTRY);
      if (india) {
        setForm(f =>
          f.country_living_in
            ? f
            : { ...f, country_living_in: india.name, country_id: india.id },
        );
      }
    } catch (err) {
      setOptionsError(err.message || 'Unable to load the form.');
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const next = async () => {
    if (submitting) {
      return;
    }
    const found = validateStep(step, form);
    setErrors(found);
    setError('');
    if (Object.keys(found).length) {
      setError('Please check the highlighted fields.');
      return;
    }
    setSubmitting(true);
    try {
      if (step === PHOTO_STEP) {
        await submitRegistrationPhoto(account.memberId, account.token, photo);
      } else if (step === 1) {
        const data = await registerAccount(stepPayload(1, form));
        setAccount({
          memberId: data.member.id,
          profileId: data.member.profile_id,
          token: data.registration_token,
        });
      } else {
        await submitRegistrationStep(
          step,
          account.memberId,
          account.token,
          stepPayload(step, form),
        );
      }
      // Analytics: each step completed, then the whole sign-up.
      logEvent('sign_up_step', { step });
      if (step === STEPS.length) {
        logEvent('sign_up', { method: 'app', photo: photo ? 'yes' : 'no' });
        setDone(true);
      } else {
        setStep(step + 1);
      }
    } catch (err) {
      const fieldErrors = Object.fromEntries(
        Object.entries(err.fieldErrors || {}).map(([k, v]) => [
          k === 'birth_date_time' ? 'dob' : k,
          [].concat(v)[0],
        ]),
      );
      setErrors(fieldErrors);
      setError(
        Object.keys(fieldErrors).some(
          k => k in form || k === 'dob' || k === 'birth_time',
        )
          ? 'Please check the highlighted fields.'
          : err.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Step 1 cannot be resubmitted once the account exists.
  const canGoBack = step > 2;
  const back = () => {
    setErrors({});
    setError('');
    setStep(step - 1);
  };

  if (!options) {
    return (
      <Screen
        edges={['bottom', 'left', 'right']}
        style={styles.center}
        footer={<BorderBand />}
      >
        {optionsError ? (
          <>
            <Text style={styles.error}>{optionsError}</Text>
            <AppButton title="Retry" icon={RefreshCw} onPress={loadOptions} />
          </>
        ) : (
          <TopiLoader message="Loading the sign-up form..." />
        )}
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen
        edges={['bottom', 'left', 'right']}
        style={styles.center}
        footer={<BorderBand />}
      >
        <Text style={styles.title} accessibilityRole="header">
          Your profile is ready
        </Text>
        <Text style={styles.subtitle}>
          Your profile ID is{' '}
          <Text style={styles.profileId}>{account?.profileId}</Text>. Log in
          with your mobile number, email or profile ID.
          {photo ? '' : ' You can add a photo from your profile.'}
        </Text>
        <AppButton
          title="Log in"
          // Back to Login if it is below; else replaces this screen with it.
          onPress={() => navigation.popTo('Login')}
        />
      </Screen>
    );
  }

  const { title, subtitle, Component } = STEPS[step - 1];

  return (
    // key: a new step starts scrolled to the top.
    <Screen
      key={step}
      scroll
      edges={['bottom', 'left', 'right']}
      style={styles.content}
      footer={<BorderBand />}
    >
      <View
        style={styles.progress}
        accessibilityLabel={`Step ${step} of ${STEPS.length}`}
      >
        {STEPS.map((s, i) => (
          <View
            key={s.title}
            style={[styles.progressBar, i < step && styles.progressDone]}
          />
        ))}
      </View>
      <Text style={styles.stepLabel}>
        Step {step} of {STEPS.length}
      </Text>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.card}>
        {step === PHOTO_STEP ? (
          <PhotoStep
            photo={photo}
            onChange={p => {
              setPhoto(p);
              setError('');
              setErrors({});
            }}
            error={errors.photo}
          />
        ) : (
          <Component form={form} set={set} errors={errors} options={options} />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      <AppButton
        title={
          step === PHOTO_STEP
            ? photo
              ? 'Upload and Finish'
              : 'Skip for Now'
            : step === 1
            ? 'Create Account'
            : 'Continue'
        }
        onPress={next}
        loading={submitting}
      />
      {canGoBack ? (
        <AppButton
          title="Back"
          variant="secondary"
          onPress={back}
          disabled={submitting}
          style={styles.back}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: spacing.lg },
  center: { flex: 1, justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  progressDone: { backgroundColor: colors.primary },
  stepLabel: { ...typography.caption, color: colors.textSecondary },
  title: {
    ...typography.title,
    color: colors.heading,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  profileId: { ...typography.label, color: colors.primary },
  error: { ...typography.label, color: colors.error, marginBottom: spacing.md },
  // The step's fields (or photo) and the form error are one card with the
  // soft shadow; the buttons sit below it. Its own gap is dropped: each field
  // already has its margin.
  card: {
    ...cardStyle,
    gap: 0,
    paddingBottom: spacing.xs,
    marginBottom: spacing.lg,
  },
  back: { marginTop: spacing.md },
});
