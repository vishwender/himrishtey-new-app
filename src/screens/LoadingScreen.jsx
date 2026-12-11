import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import BrandLogo, { useLogoSize } from '../components/BrandLogo';
import { colors, spacing } from '../theme';

// Shown while the saved session is restored. The logo sits exactly in the
// centre: LoginScreen starts its logo here and glides it into place.
export default function LoadingScreen() {
  const logoSize = useLogoSize();

  return (
    <View style={styles.container}>
      <BrandLogo />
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
  // Absolute, so the spinner does not push the logo off centre.
  spinner: { position: 'absolute', top: '50%' },
});
