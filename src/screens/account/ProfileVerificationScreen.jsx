import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BadgeCheck, KeyRound, Send } from 'lucide-react-native';

import { getCurrentMember } from '../../api/authApi';
import {
  requestVerificationOtp,
  verifyMobileOtp,
} from '../../api/verificationApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import {
  colors,
  iconColor,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { isVerifiedMember } from '../home/discoverFeed';

const RESEND_AFTER_SECONDS = 30;

// Profile Verification: the old app's structure awaiting redesign. Verifies
// the registered mobile number with a 4-digit SMS code
// (profile/mobile-verification/otp/request, then /verify). Reads the
// profile once with getCurrentMember (read only; the session's `user` is
// used until then) to show whether the account is already verified. After a
// correct code it reads the profile again and passes it to updateUser, so
// the Verified badges update everywhere.
export default function ProfileVerificationScreen() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [otpError, setOtpError] = useState('');
  const [notice, setNotice] = useState('');
  const mounted = useRef(true);
  const memberId = user?.id;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // Reads the profile; returns it when it is the signed-in member's.
  const readProfile = useCallback(async () => {
    const member = await getCurrentMember();
    if (String(member?.id) !== String(memberId)) {
      throw new Error('');
    }
    return member;
  }, [memberId]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const member = await readProfile();
      if (mounted.current) {
        setProfile(member);
      }
    } catch (err) {
      if (mounted.current) {
        setLoadError(err?.message || 'Unable to check your profile.');
      }
    } finally {
      if (mounted.current) {
        setLoading(false);
      }
    }
  }, [readProfile]);

  useEffect(() => {
    load();
  }, [load]);

  // Marks the screen verified and shares the fresh profile with the session.
  const markVerified = async () => {
    setConfirmed(true);
    setChallenge(null);
    setOtp('');
    try {
      const member = await readProfile();
      updateUser(member);
      if (mounted.current) {
        setProfile(member);
      }
    } catch {
      // The verification happened; the badge updates on the next read.
    }
  };

  const run = async action => {
    if (busy) {
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setError('');
    setOtpError('');
    setNotice('');
    try {
      await action();
    } catch (err) {
      if (!mounted.current) {
        return;
      }
      const remaining = err?.original?.response?.data?.attempts_remaining;
      const otpField = [].concat(err?.fieldErrors?.otp || [])[0];
      if (typeof remaining === 'number' && remaining > 0) {
        // A wrong code that can still be retried belongs to the code field.
        setOtpError(
          `${err.message} (${remaining} ${
            remaining === 1 ? 'attempt' : 'attempts'
          } left)`,
        );
      } else if (otpField) {
        setOtpError(otpField);
      } else {
        setError(err?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  };

  const sendOtp = (isResend = false) =>
    run(async () => {
      const data = await requestVerificationOtp();
      if (!mounted.current) {
        return;
      }
      if (data?.alreadyVerified) {
        await markVerified();
        return;
      }
      setChallenge(data);
      setOtp('');
      setResendIn(RESEND_AFTER_SECONDS);
      if (isResend) {
        setNotice('A new OTP has been sent.');
      }
    });

  const verify = () => {
    if (!/^\d{4}$/.test(otp)) {
      setError('');
      setOtpError('Enter the 4-digit OTP.');
      return;
    }
    run(async () => {
      await verifyMobileOtp(challenge.challenge_id, otp);
      if (mounted.current) {
        await markVerified();
      }
    });
  };

  if (loading && !profile) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Checking your profile...</Text>
      </Screen>
    );
  }

  const member = profile || user;
  const verified = confirmed || isVerifiedMember(member);
  const mobile = String(member?.mobile_number ?? '').trim();
  const minutes = Math.max(1, Math.ceil((challenge?.expires_in || 300) / 60));

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Profile Verification
      </Text>
      <Text style={styles.muted}>
        {verified
          ? 'Your mobile number is verified.'
          : 'Verify the mobile number registered with your account using a 4-digit SMS code.'}
      </Text>

      {loadError ? (
        <View style={styles.loadError} accessibilityLiveRegion="polite">
          <Text style={styles.errorLeft}>{loadError}</Text>
          <Pressable
            onPress={load}
            disabled={loading}
            style={styles.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry checking your profile"
          >
            <Text style={styles.link}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        {verified ? (
          <View style={styles.verifiedRow}>
            <BadgeCheck size={28} color={iconColor(BadgeCheck)} />
            <Text style={styles.verifiedText}>Profile verified</Text>
          </View>
        ) : null}
        <Text style={styles.caption}>Registered mobile number</Text>
        <Text selectable style={styles.value}>
          {mobile || 'Not added yet'}
        </Text>
      </View>

      {verified ? null : challenge ? (
        // The OTP step is a second card, with its Verify button inside.
        <View style={styles.card}>
          <Text style={styles.body}>
            {`We sent a 4-digit code to ${
              challenge.mobile_number || 'your registered mobile number'
            }. It is valid for ${minutes} minutes.`}
          </Text>
          <AppTextInput
            label="OTP"
            placeholder="Enter 4-digit OTP"
            icon={KeyRound}
            value={otp}
            onChangeText={text => {
              setOtp(text.replace(/\D/g, '').slice(0, 4));
              setOtpError('');
            }}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={4}
            editable={!busy}
            error={otpError}
            onSubmitEditing={verify}
          />
          <View style={styles.resendRow}>
            {resendIn > 0 ? (
              <Text style={styles.caption}>{`Resend OTP in ${resendIn}s`}</Text>
            ) : (
              <Pressable
                onPress={() => sendOtp(true)}
                disabled={busy}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>Resend OTP</Text>
              </Pressable>
            )}
          </View>
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <AppButton
            title="Verify"
            icon={BadgeCheck}
            onPress={verify}
            loading={busy}
            style={styles.button}
          />
        </View>
      ) : (
        <>
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <AppButton
            title="Send Verification OTP"
            icon={Send}
            onPress={() => sendOtp()}
            loading={busy}
            disabled={!mobile}
            style={styles.button}
          />
        </>
      )}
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
    marginBottom: spacing.lg,
  },
  body: { ...typography.body, color: colors.text, marginBottom: spacing.md },
  caption: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.label, color: colors.text, marginTop: spacing.xs },
  link: { ...typography.label, color: colors.primary },
  notice: {
    ...typography.body,
    color: colors.success,
    marginBottom: spacing.sm,
  },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  errorLeft: { ...typography.body, color: colors.error },
  loadError: { marginBottom: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  verifiedText: { ...typography.heading, color: colors.heading },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: spacing.md,
  },
  button: { marginTop: spacing.sm },
});
