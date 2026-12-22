import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  KeyRound,
  Lock,
  LogIn,
  MessageSquare,
  Send,
  User,
} from 'lucide-react-native';

import { login, requestLoginOtp, verifyLoginOtp } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import BorderBand from '../../components/BorderBand';
import BrandLogo from '../../components/BrandLogo';
import Ornament from '../../components/Ornament';
import { cardStyle } from '../../components/profile/ProfileSectionCard';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { logEvent } from '../../services/analytics';
import { brand, colors, radius, spacing, typography } from '../../theme';

const RESEND_AFTER_SECONDS = 30;
// Smaller than on Welcome (70%) so the form fits between the bands on
// small phones. Logo artwork is 1017x314.
const LOGO_SHARE = 0.55;
const LOGO_MAX_WIDTH = 260;
const MODES = [
  { key: 'password', label: 'Password', icon: Lock },
  { key: 'otp', label: 'OTP', icon: MessageSquare },
];

// Log in with a password, or with an OTP sent by SMS to the registered
// mobile number (request → verify). Both end in signIn(token, member).
export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const { width: screenWidth } = useWindowDimensions();
  const logoWidth = Math.min(screenWidth * LOGO_SHARE, LOGO_MAX_WIDTH);
  const logoSize = { width: logoWidth, height: (logoWidth * 314) / 1017 };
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
  // error: a message about the whole form, shown above the button.
  // fieldErrors: {login, password, otp} messages shown under those fields.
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

  // Typing in a field clears its error.
  const clearFieldError = name =>
    setFieldErrors(e => (e[name] ? { ...e, [name]: undefined } : e));

  // Shows the problems found before calling the API under their fields.
  // Returns true when there were any.
  const showFieldErrors = errors => {
    const found = Object.keys(errors).length > 0;
    if (found) {
      setError('');
      setNotice('');
      setFieldErrors(errors);
    }
    return found;
  };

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
      const hasFieldErrors = Object.keys(errors).length > 0;
      setFieldErrors(errors);
      setError(hasFieldErrors ? '' : err.message || 'Login failed.');
      setNeedsNewOtp(
        otpStep === 'verify' && err.status === 422 && !hasFieldErrors,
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
    const errors = {};
    if (!identifier.trim()) {
      errors.login = 'Enter your email, mobile number or profile ID.';
    }
    if (!password) {
      errors.password = 'Enter your password.';
    }
    if (showFieldErrors(errors)) {
      return;
    }
    run(
      async () => {
        const { token, member } = await login(identifier, password);
        logEvent('login', { method: 'password' });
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
    if (
      showFieldErrors(
        identifier.trim()
          ? {}
          : { login: 'Enter your email, mobile number or profile ID.' },
      )
    ) {
      return;
    }
    sendOtp();
  };

  const handleVerifyOtp = () => {
    if (
      showFieldErrors(
        /^\d{4}$/.test(otp) ? {} : { otp: 'Enter the 4-digit OTP.' },
      )
    ) {
      return;
    }
    run(
      async () => {
        const { token, member } = await verifyLoginOtp(challengeId, otp);
        logEvent('login', { method: 'otp' });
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
    <Screen
      scroll
      edges={['bottom', 'left', 'right']}
      style={styles.content}
      footer={<BorderBand />}
    >
      <BrandLogo style={[logoSize, styles.logo]} />
      <Text style={styles.title} accessibilityRole="header">
        Welcome back
      </Text>
      <Text style={styles.subtitle}>Log in to continue.</Text>
      <Ornament style={styles.ornament} />

      <View style={styles.card}>
        <View style={styles.modes}>
          {MODES.map(m => {
            const selected = m.key === mode;
            const ModeIcon = m.icon;
            return (
              <Pressable
                key={m.key}
                onPress={() => switchMode(m.key)}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: submitting }}
                style={[styles.mode, selected && styles.modeSelected]}
              >
                <ModeIcon
                  size={16}
                  color={selected ? colors.onPrimary : colors.textSecondary}
                />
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
              We sent a 4-digit code to {maskedMobile}. It is valid for 5
              minutes.
            </Text>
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
            placeholder="Enter email, mobile or profile ID"
            icon={User}
            value={identifier}
            onChangeText={text => {
              setIdentifier(text);
              clearFieldError('login');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            error={fieldErrors.login}
            onSubmitEditing={mode === 'otp' ? handleSendOtp : undefined}
            style={mode === 'otp' ? styles.lastField : undefined}
          />
        )}

        {mode === 'password' ? (
          <>
            <AppTextInput
              label="Password"
              placeholder="Enter your password"
              icon={Lock}
              value={password}
              onChangeText={text => {
                setPassword(text);
                clearFieldError('password');
              }}
              secureTextEntry
              textContentType="password"
              error={fieldErrors.password}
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
          <AppButton
            title="Log in"
            icon={LogIn}
            onPress={handleLogin}
            loading={submitting}
          />
        ) : null}
        {mode === 'otp' && !verifying ? (
          <AppButton
            title="Send OTP"
            icon={Send}
            onPress={handleSendOtp}
            loading={submitting}
          />
        ) : null}
        {verifying ? (
          <AppButton
            title="Verify & log in"
            icon={LogIn}
            onPress={handleVerifyOtp}
            loading={submitting}
          />
        ) : null}
      </View>

      <View style={styles.links}>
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
        <Pressable
          onPress={() => navigation.navigate('Help')}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={styles.link}>Need help?</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Top-aligned, not centred, so the logo stays put when the form changes
  // height (Password vs OTP mode, OTP step, error messages).
  content: { flexGrow: 1, paddingTop: spacing.md },
  logo: {
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  title: { ...typography.title, color: colors.heading, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  ornament: { marginBottom: spacing.lg },
  // The form (mode switch to main button) is one card with the soft shadow.
  // Its own gap is dropped: each field already has its margin.
  card: { ...cardStyle, gap: 0 },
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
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
  // One row, so both links fit above the border band on small phones; they
  // wrap when large text needs it.
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.lg,
    rowGap: spacing.md,
    marginTop: spacing.lg,
  },
  signUp: { flexDirection: 'row' },
  signUpText: { ...typography.label, color: colors.textSecondary },
});
