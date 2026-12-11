import React, { useCallback, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { login } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import BrandLogo from '../../components/BrandLogo';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { brand, colors, spacing, typography } from '../../theme';

export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const intro = useIntroAnimation();

  const handleLogin = async () => {
    if (submitting) {
      return;
    }
    if (!identifier.trim() || !password) {
      setError('Enter your email, mobile number or profile ID and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const { token, member } = await login(identifier, password);
      await signIn(token, member);
    } catch (err) {
      setError(err.message || 'Login failed.');
      setFieldErrors(err.fieldErrors || {});
      setSubmitting(false);
    }
  };

  return (
    <View ref={intro.rootRef} style={styles.root} collapsable={false}>
      <Screen
        scroll
        edges={['top', 'bottom', 'left', 'right']}
        style={styles.content}
      >
        <Animated.View
          ref={intro.logoRef}
          onLayout={intro.start}
          collapsable={false}
          style={[styles.logo, intro.logoStyle]}
        >
          <BrandLogo />
        </Animated.View>
        <Animated.View style={intro.formStyle}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Log in to continue</Text>

          <AppTextInput
            label="Email, mobile or profile ID"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            error={fieldErrors.login?.[0]}
          />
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

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <AppButton
            title="Log in"
            onPress={handleLogin}
            loading={submitting}
          />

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
        </Animated.View>
      </Screen>
    </View>
  );
}

const INTRO_DURATION = 600;
const FORM_SLIDE = 80;

// Opening animation: the logo starts in the centre of the screen, where
// LoadingScreen showed it, and glides up into place while the form slides
// up from below and fades in. Skipped when the phone's "Remove animations"
// setting is on. Runs once per mount, so coming back from Sign up or
// Forgot password does not replay it.
function useIntroAnimation() {
  const rootRef = useRef(null);
  const logoRef = useRef(null);
  const started = useRef(false);
  const logoShift = useRef(new Animated.Value(0)).current;
  const form = useRef(new Animated.Value(0)).current;
  const [logoVisible, setLogoVisible] = useState(false);

  const start = useCallback(async () => {
    if (started.current) {
      return;
    }
    started.current = true;

    const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(
      () => false,
    );
    if (reduceMotion) {
      form.setValue(1);
      setLogoVisible(true);
      return;
    }

    const offset = await centreOffset(rootRef.current, logoRef.current);
    logoShift.setValue(offset);
    setLogoVisible(true);
    Animated.parallel([
      Animated.timing(logoShift, {
        toValue: 0,
        duration: INTRO_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(form, {
        toValue: 1,
        duration: INTRO_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [form, logoShift]);

  return {
    rootRef,
    logoRef,
    start,
    logoStyle: {
      opacity: logoVisible ? 1 : 0,
      transform: [{ translateY: logoShift }],
    },
    formStyle: {
      opacity: form,
      transform: [
        {
          translateY: form.interpolate({
            inputRange: [0, 1],
            outputRange: [FORM_SLIDE, 0],
          }),
        },
      ],
    },
  };
}

// How far the logo is above the screen centre (0 if it cannot be measured).
// Never waits more than MEASURE_TIMEOUT, so the form always appears.
const MEASURE_TIMEOUT = 200;

function centreOffset(root, logo) {
  const measure = view =>
    new Promise(resolve => {
      if (!view?.measureInWindow) {
        resolve(null);
        return;
      }
      setTimeout(() => resolve(null), MEASURE_TIMEOUT);
      view.measureInWindow((x, y, width, height) => resolve({ y, height }));
    });
  return Promise.all([measure(root), measure(logo)]).then(([r, l]) =>
    r && l ? r.y + r.height / 2 - (l.y + l.height / 2) : 0,
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
  logo: {
    alignSelf: 'center',
    marginBottom: spacing.xxl,
  },
  title: { ...typography.title, color: colors.heading, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  passwordField: { marginBottom: spacing.sm },
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg },
  link: { ...typography.label, color: colors.primary },
  signUp: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  signUpText: { ...typography.label, color: colors.textSecondary },
  error: { ...typography.label, color: colors.error, marginBottom: spacing.md },
});
