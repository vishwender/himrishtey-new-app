import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import BrandLogo, { useLogoSize } from '../components/BrandLogo';
import { colors, spacing } from '../theme';

// Shown while the saved session is restored. The logo sits exactly in the
// centre: WelcomeScreen starts its logo here and glides it into place.
// spinnerOnly: no logo and no background (LoadingOverlay's last fade).
export default function LoadingScreen({ spinnerOnly = false }) {
  const logoSize = useLogoSize();

  return (
    <View style={[styles.container, spinnerOnly && styles.transparent]}>
      {spinnerOnly ? null : <BrandLogo />}
      <ActivityIndicator
        size="small"
        color={colors.primary}
        style={[
          styles.spinner,
          { marginTop: logoSize.height / 2 + spacing.xl },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  transparent: { backgroundColor: 'transparent' },
  // Absolute, so the spinner does not push the logo off centre.
  spinner: { position: 'absolute', top: '50%' },
});
