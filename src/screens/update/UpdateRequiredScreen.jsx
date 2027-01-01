import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import AppButton from '../../components/AppButton';
import BrandLogo from '../../components/BrandLogo';
import Screen from '../../components/Screen';
import { useAppUpdate } from '../../context/AppUpdateContext';
import { brand, colors, spacing, typography } from '../../theme';

// In place of the whole app (AppNavigator) when this version is older than
// the oldest one still allowed: only Update. The member stays signed in.
export default function UpdateRequiredScreen() {
  const { update } = useAppUpdate();
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <BrandLogo />
      <View style={styles.words}>
        <Text style={styles.title} accessibilityRole="header">
          Update required
        </Text>
        <Text style={styles.text}>
          This version of {brand.name} no longer works. Please update it on
          Google Play to continue.
        </Text>
      </View>
      <AppButton title="Update" onPress={update} style={styles.button} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.xl,
  },
  words: { gap: spacing.sm },
  title: { ...typography.title, color: colors.heading, textAlign: 'center' },
  text: { ...typography.body, color: colors.text, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
