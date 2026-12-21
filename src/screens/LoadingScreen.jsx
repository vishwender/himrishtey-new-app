import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

import BrandLogo, { useLogoSize } from '../components/BrandLogo';
import TopiSpinner from '../components/TopiSpinner';
import { brand, colors } from '../theme';

// The background picture's shape, and the logo's width as a share of its
// width. It is larger than the screen, which cuts off its edges. Android's
// splash (splash_screen.xml and res/values*/dimens.xml) uses the same sizes,
// so nothing moves in between.
const MAP_RATIO = 2660 / 1240;
const LOGO_SHARE = 756 / 1240;

// Shown while the saved session is restored: the logo over the Himachal
// map and faded town names.
// The logo sits exactly in the centre: WelcomeScreen starts its logo here and
// glides it into place.
// withoutLogo: only the map and spinner, on no background, for
// LoadingOverlay's last fade over Welcome, which shows its own logo by then.
export default function LoadingScreen({ withoutLogo = false }) {
  const logoSize = useLogoSize();
  const mapWidth = logoSize.width / LOGO_SHARE;

  return (
    <View style={[styles.container, withoutLogo && styles.transparent]}>
      <Image
        source={brand.splashMap}
        style={[styles.map, { width: mapWidth, height: mapWidth * MAP_RATIO }]}
        fadeDuration={0}
        accessible={false}
      />
      {withoutLogo ? null : <BrandLogo />}
      <TopiSpinner style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  transparent: { backgroundColor: 'transparent' },
  // Absolute, so they do not push the logo off centre.
  map: { position: 'absolute' },
  // Near the bottom, clear of the map.
  spinner: { position: 'absolute', bottom: '12%' },
});
