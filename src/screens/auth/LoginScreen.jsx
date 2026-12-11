import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { login } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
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
  const { width: screenWidth } = useWindowDimensions();
  // Logo artwork is 1017x314; size it from the screen, capped for tablets.
  const logoWidth = Math.min(screenWidth * 0.7, 320);
  const logoSize = { width: logoWidth, height: (logoWidth * 314) / 1017 };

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
    <Screen
      scroll
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.content}
    >
      <Image
        source={brand.logo}
        style={[styles.logo, logoSize]}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel={brand.name}
      />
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

      <AppButton title="Log in" onPress={handleLogin} loading={submitting} />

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
