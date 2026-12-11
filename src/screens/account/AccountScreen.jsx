import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { LogOut } from 'lucide-react-native';

import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, typography } from '../../theme';

export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.title}>Account</Text>
      {user?.full_name ? (
        <Text style={styles.body}>{user.full_name}</Text>
      ) : null}
      <AppButton
        title="Log out"
        icon={LogOut}
        variant="secondary"
        onPress={handleSignOut}
        loading={signingOut}
        style={styles.button}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
    color: colors.heading,
    marginBottom: spacing.sm,
  },
  body: { ...typography.body, color: colors.textSecondary },
  button: { marginTop: spacing.xl },
});
