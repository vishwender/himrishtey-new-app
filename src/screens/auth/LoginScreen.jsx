import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { login } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, typography } from '../../theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleLogin = async () => {
    if (submitting) {
      return;
    }
    if (!identifier.trim() || !password) {
      setError('Enter your email or mobile number and password.');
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
      <Text style={styles.title}>Welcome back</Text>
      <Text style={styles.subtitle}>Log in to continue</Text>

      <AppTextInput
        label="Email or mobile"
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
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <AppButton title="Log in" onPress={handleLogin} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  title: { ...typography.title, color: colors.text, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  error: { ...typography.label, color: colors.error, marginBottom: spacing.md },
});
