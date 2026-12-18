import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyRound, Lock, Phone, Send, ShieldCheck } from 'lucide-react-native';

import {
  requestPasswordResetOtp,
  resetPassword,
  verifyPasswordResetOtp,
} from '../../api/authApi';
import AppButton from '../../components/AppButton';
import BorderBand from '../../components/BorderBand';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { cardStyle } from '../../components/profile/ProfileSectionCard';
import { MIN_PASSWORD_LENGTH } from './signup/signupForm';
import { colors, radius, spacing, typography } from '../../theme';

const RESEND_AFTER_SECONDS = 30;
const MOBILE_PATTERN = /^[6-9]\d{9}$/;
const STEPS = ['mobile', 'otp', 'password'];

// Mobile number → OTP → new password → done.
export default function ForgotPasswordScreen({ navigation }) {
  const [step, setStep] = useState('mobile');
  const [mobile, setMobile] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [doneMessage, setDoneMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  // error: a message about the whole step, shown above the button.
  // fieldErrors: {mobile_number, otp, password, password_confirmation}
  // messages shown under those fields.
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // Typing in a field clears its error.
  const clearFieldError = name =>
    setFieldErrors(e => (e[name] ? { ...e, [name]: undefined } : e));

  // Shows a problem found before calling the API under its field.
  const showFieldError = (name, message) => {
    setError('');
    setNotice('');
    setFieldErrors({ [name]: message });
  };

  // Runs one API step with shared loading and error handling.
  const run = async action => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    setNotice('');
    try {
      await action();
    } catch (err) {
      // Laravel sends {field: [messages]}; show the first under the field.
      const errors = Object.fromEntries(
        Object.entries(err.fieldErrors || {}).map(([k, v]) => [
          k,
          [].concat(v)[0],
        ]),
      );
      const remaining = err.original?.response?.data?.attempts_remaining;
      if (typeof remaining === 'number' && remaining > 0) {
        // A wrong OTP that can still be retried belongs to the OTP field.
        errors.otp = `${err.message} (${remaining} attempts left)`;
      }
      setFieldErrors(errors);
      setError(
        Object.keys(errors).length > 0
          ? ''
          : err.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const sendOtp = (isResend = false) =>
    run(async () => {
      const data = await requestPasswordResetOtp(mobile);
      setChallengeId(data.challenge_id);
      setMaskedMobile(data.mobile_number);
      setOtp('');
      setResendIn(RESEND_AFTER_SECONDS);
      setStep('otp');
      if (isResend) {
        setNotice('A new OTP has been sent.');
      }
    });

  const handleSendOtp = () => {
    if (!MOBILE_PATTERN.test(mobile)) {
      showFieldError(
        'mobile_number',
        'Enter your 10-digit registered mobile number.',
      );
      return;
    }
    sendOtp();
  };

  const handleVerifyOtp = () => {
    if (!/^\d{4}$/.test(otp)) {
      showFieldError('otp', 'Enter the 4-digit OTP.');
      return;
    }
    run(async () => {
      const data = await verifyPasswordResetOtp(challengeId, otp);
      setResetToken(data.reset_token);
      setStep('password');
    });
  };

  const handleReset = () => {
    if (password.length < MIN_PASSWORD_LENGTH) {
      showFieldError(
        'password',
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (password !== confirmation) {
      showFieldError('password_confirmation', 'Passwords do not match.');
      return;
    }
    run(async () => {
      const message = await resetPassword(resetToken, password, confirmation);
      setDoneMessage(message || 'Password reset successfully.');
      setStep('done');
    });
  };

  // An expired challenge or reset token means starting again.
  const startOver = () => {
    setStep('mobile');
    setOtp('');
    setPassword('');
    setConfirmation('');
    setError('');
    setFieldErrors({});
    setNotice('');
  };

  const stepIndex = STEPS.indexOf(step);

  // Each step's title and subtitle, above its card; null when done.
  const heading = {
    mobile: {
      title: 'Forgot password?',
      subtitle:
        'Enter the mobile number registered with your profile. We will send you an OTP to reset your password.',
    },
    otp: {
      title: 'Enter OTP',
      subtitle: `We sent a 4-digit code to ${maskedMobile}. It is valid for 5 minutes.`,
    },
    password: {
      title: 'Set a new password',
      subtitle: `Use at least ${MIN_PASSWORD_LENGTH} characters. You will be logged out of all devices.`,
    },
  }[step];

  return (
    <Screen
      scroll
      edges={['bottom', 'left', 'right']}
      style={styles.content}
      footer={<BorderBand />}
    >
      {stepIndex >= 0 ? (
        <View
          style={styles.progress}
          accessibilityLabel={`Step ${stepIndex + 1} of 3`}
        >
          {STEPS.map((s, i) => (
            <View
              key={s}
              style={[
                styles.progressBar,
                i <= stepIndex && styles.progressDone,
              ]}
            />
          ))}
        </View>
      ) : null}

      {heading ? (
        <>
          <Text style={styles.title} accessibilityRole="header">
            {heading.title}
          </Text>
          <Text style={styles.subtitle}>{heading.subtitle}</Text>

          <View style={styles.card}>
            {step === 'mobile' ? (
              <AppTextInput
                label="Mobile number"
                placeholder="Enter 10-digit mobile number"
                icon={Phone}
                value={mobile}
                onChangeText={text => {
                  setMobile(text.replace(/\D/g, '').slice(0, 10));
                  clearFieldError('mobile_number');
                }}
                keyboardType="number-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                maxLength={10}
                error={fieldErrors.mobile_number}
                onSubmitEditing={handleSendOtp}
              />
            ) : null}

            {step === 'otp' ? (
              <>
                <AppTextInput
                  label="OTP"
                  placeholder="Enter 4-digit OTP"
                  icon={KeyRound}
                  value={otp}
                  onChangeText={text => {
                    setOtp(text.replace(/\D/g, '').slice(0, 4));
                    clearFieldError('otp');
                  }}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  maxLength={4}
                  error={fieldErrors.otp}
                  onSubmitEditing={handleVerifyOtp}
                />
                <View style={styles.row}>
                  <Pressable
                    onPress={startOver}
                    accessibilityRole="button"
                    hitSlop={8}
                  >
                    <Text style={styles.link}>Change number</Text>
                  </Pressable>
                  {resendIn > 0 ? (
                    <Text style={styles.muted}>Resend OTP in {resendIn}s</Text>
                  ) : (
                    <Pressable
                      onPress={() => sendOtp(true)}
                      disabled={submitting}
                      accessibilityRole="button"
                      hitSlop={8}
                    >
                      <Text style={styles.link}>Resend OTP</Text>
                    </Pressable>
                  )}
                </View>
              </>
            ) : null}

            {step === 'password' ? (
              <>
                <AppTextInput
                  label="New password"
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  icon={Lock}
                  value={password}
                  onChangeText={text => {
                    setPassword(text);
                    clearFieldError('password');
                  }}
                  secureTextEntry
                  textContentType="newPassword"
                  autoComplete="new-password"
                  error={fieldErrors.password}
                />
                <AppTextInput
                  label="Confirm new password"
                  placeholder="Re-enter new password"
                  icon={Lock}
                  value={confirmation}
                  onChangeText={text => {
                    setConfirmation(text);
                    clearFieldError('password_confirmation');
                  }}
                  secureTextEntry
                  textContentType="newPassword"
                  error={fieldErrors.password_confirmation}
                  onSubmitEditing={handleReset}
                />
              </>
            ) : null}

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {error && /expired|invalid/i.test(error) && step !== 'mobile' ? (
              <Pressable
                onPress={startOver}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={[styles.link, styles.startOver]}>Start again</Text>
              </Pressable>
            ) : null}

            {step === 'mobile' ? (
              <AppButton
                title="Send OTP"
                icon={Send}
                onPress={handleSendOtp}
                loading={submitting}
              />
            ) : null}
            {step === 'otp' ? (
              <AppButton
                title="Verify OTP"
                icon={ShieldCheck}
                onPress={handleVerifyOtp}
                loading={submitting}
              />
            ) : null}
            {step === 'password' ? (
              <AppButton
                title="Reset password"
                onPress={handleReset}
                loading={submitting}
              />
            ) : null}
          </View>
        </>
      ) : null}

      {step === 'done' ? (
        <View style={styles.done}>
          <Text style={styles.title} accessibilityRole="header">
            Password changed
          </Text>
          <Text style={styles.subtitle}>{doneMessage}</Text>
          <AppButton
            title="Back to log in"
            // popTo returns to the Login screen below; navigate would open a second one.
            onPress={() => navigation.popTo('Login')}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: spacing.lg },
  progress: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xl },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  progressDone: { backgroundColor: colors.primary },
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
  },
  link: { ...typography.label, color: colors.primary },
  muted: { ...typography.label, color: colors.textSecondary },
  notice: {
    ...typography.label,
    color: colors.success,
    marginBottom: spacing.md,
  },
  error: { ...typography.label, color: colors.error, marginBottom: spacing.md },
  // A step's fields, messages and button are one card with the soft shadow.
  // Its own gap is dropped: each field already has its margin.
  card: { ...cardStyle, gap: 0 },
  startOver: { marginBottom: spacing.lg },
  done: { flex: 1, justifyContent: 'center' },
});
