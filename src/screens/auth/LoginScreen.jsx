import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { login, requestLoginOtp, verifyLoginOtp } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import BrandLogo from '../../components/BrandLogo';
import Ornament from '../../components/Ornament';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { brand, colors, radius, spacing, typography } from '../../theme';

const RESEND_AFTER_SECONDS = 30;
const MODES = [
  { key: 'password', label: 'Password' },
  { key: 'otp', label: 'OTP' },
];

// Log in with a password, or with an OTP sent by SMS to the registered
// mobile number (request → verify). Both end in signIn(token, member).
export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // OTP mode: 'request' asks for the identifier, 'verify' for the code.
  const [otpStep, setOtpStep] = useState('request');
  const [challengeId, setChallengeId] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState('');
  // Set when the OTP challenge is spent or expired: only a new OTP helps.
  const [needsNewOtp, setNeedsNewOtp] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const clearMessages = () => {
    setError('');
    setFieldErrors({});
    setNotice('');
    setNeedsNewOtp(false);
  };

  // Runs one API call with shared loading and error handling. A successful
  // login keeps the button busy: the screen is replaced by the app.
  const run = async (action, { keepBusyOnSuccess = false } = {}) => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    clearMessages();
    try {
      await action();
      if (!keepBusyOnSuccess) {
        setSubmitting(false);
      }
    } catch (err) {
      const errors = err.fieldErrors || {};
      const remaining = err.original?.response?.data?.attempts_remaining;
      setError(
        typeof remaining === 'number' && remaining > 0
          ? `${err.message} (${remaining} attempts left)`
          : err.message || 'Login failed.',
      );
      setFieldErrors(errors);
      setNeedsNewOtp(
        otpStep === 'verify' &&
          err.status === 422 &&
          Object.keys(errors).length === 0 &&
          !(typeof remaining === 'number' && remaining > 0),
      );
      setSubmitting(false);
    }
  };

  const switchMode = next => {
    if (submitting || next === mode) {
      return;
    }
    setMode(next);
    clearMessages();
  };

  const handleLogin = () => {
    if (!identifier.trim() || !password) {
      setError('Enter your email, mobile number or profile ID and password.');
      return;
    }
    run(
      async () => {
        const { token, member } = await login(identifier, password);
        await signIn(token, member);
      },
      { keepBusyOnSuccess: true },
    );
  };

  const sendOtp = (isResend = false) =>
    run(async () => {
      const data = await requestLoginOtp(identifier);
      setChallengeId(data.challenge_id);
      setMaskedMobile(data.mobile_number);
      setOtp('');
      setResendIn(RESEND_AFTER_SECONDS);
      setOtpStep('verify');
      if (isResend) {
        setNotice('A new OTP has been sent.');
      }
    });

  const handleSendOtp = () => {
    if (!identifier.trim()) {
      setError('Enter your email, mobile number or profile ID.');
      return;
    }
    sendOtp();
  };

  const handleVerifyOtp = () => {
    if (!/^\d{4}$/.test(otp)) {
      setError('Enter the 4-digit OTP.');
      return;
    }
    run(
      async () => {
        const { token, member } = await verifyLoginOtp(challengeId, otp);
        await signIn(token, member);
      },
      { keepBusyOnSuccess: true },
    );
  };

  // Back to the identifier, e.g. to fix it or after the OTP expired.
  const changeIdentifier = () => {
    setOtpStep('request');
    setOtp('');
    setChallengeId('');
    clearMessages();
  };

  const verifying = mode === 'otp' && otpStep === 'verify';

  return (
    <Screen scroll edges={['bottom', 'left', 'right']} style={styles.content}>
      <BrandLogo style={styles.logo} />
      <Text style={styles.title}>Welcome back</Text>
      <Text style={styles.subtitle}>Log in to continue</Text>
      <Ornament style={styles.ornament} />

      <View style={styles.modes}>
        {MODES.map(m => {
          const selected = m.key === mode;
          return (
            <Pressable
              key={m.key}
              onPress={() => switchMode(m.key)}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: submitting }}
              style={[styles.mode, selected && styles.modeSelected]}
            >
              <Text
                style={[styles.modeText, selected && styles.modeTextSelected]}
              >
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {verifying ? (
        <>
          <Text style={styles.otpInfo}>
            We sent a 4-digit code to {maskedMobile}. It is valid for 5 minutes.
          </Text>
          <AppTextInput
            label="OTP"
            value={otp}
            onChangeText={text => setOtp(text.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={4}
            error={fieldErrors.otp?.[0]}
            onSubmitEditing={handleVerifyOtp}
          />
          <View style={styles.row}>
            <Pressable
              onPress={changeIdentifier}
              disabled={submitting}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.link}>Change</Text>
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
      ) : (
        <AppTextInput
          label="Email, mobile or profile ID"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          error={fieldErrors.login?.[0]}
          onSubmitEditing={mode === 'otp' ? handleSendOtp : undefined}
          style={mode === 'otp' ? styles.lastField : undefined}
        />
      )}

      {mode === 'password' ? (
        <>
          <AppTextInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            error={fieldErrors.password?.[0]}
            onSubmitEditing={handleLogin}
            style={styles.passwordField}
          />
          <Pressable
            onPress={() => navigation.navigate('ForgotPassword')}
            accessibilityRole="button"
            hitSlop={8}
            style={styles.forgot}
          >
            <Text style={styles.link}>Forgot password?</Text>
          </Pressable>
        </>
      ) : null}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {needsNewOtp && verifying ? (
        <Pressable
          onPress={changeIdentifier}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={[styles.link, styles.startOver]}>Start again</Text>
        </Pressable>
      ) : null}

      {mode === 'password' ? (
        <AppButton title="Log in" onPress={handleLogin} loading={submitting} />
      ) : null}
      {mode === 'otp' && !verifying ? (
        <AppButton
          title="Send OTP"
          onPress={handleSendOtp}
          loading={submitting}
        />
      ) : null}
      {verifying ? (
        <AppButton
          title="Verify & log in"
          onPress={handleVerifyOtp}
          loading={submitting}
        />
      ) : null}

      <View style={styles.signUp}>
        <Text style={styles.signUpText}>New to {brand.name}? </Text>
        <Pressable
          onPress={() => navigation.navigate('SignUp')}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={styles.link}>Sign up</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Top-aligned, not centred, so the logo stays put when the form changes
  // height (Password vs OTP mode, OTP step, error messages).
  content: { flexGrow: 1, paddingTop: spacing.xxl },
  logo: {
    alignSelf: 'center',
    marginBottom: spacing.xxl,
  },
  title: { ...typography.title, color: colors.heading, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  ornament: { marginBottom: spacing.xl },
  modes: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  mode: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  modeSelected: { backgroundColor: colors.primary },
  modeText: { ...typography.label, color: colors.textSecondary },
  modeTextSelected: { color: colors.onPrimary },
  otpInfo: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  passwordField: { marginBottom: spacing.sm },
  lastField: { marginBottom: spacing.lg },
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg },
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
  startOver: { marginBottom: spacing.lg },
  signUp: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  signUpText: { ...typography.label, color: colors.textSecondary },
});
