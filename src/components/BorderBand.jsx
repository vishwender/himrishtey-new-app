import React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';

import { brand } from '../theme';

// Band artwork is 931x128 and holds exactly 4 repeats of the pattern, so
// copies placed side by side join without a visible seam.
const ASPECT_RATIO = 931 / 128;
const DEFAULT_HEIGHT = 28;

// The embroidered border band from brand.borderBand: a strip of the given
// height across the full width, filled with as many copies of the artwork as
// it needs (the last one is cut off at the edge). Decorative only, so screen
// readers skip it.
export default function BorderBand({ height = DEFAULT_HEIGHT, style }) {
  const { width: screenWidth } = useWindowDimensions();
  const copyWidth = height * ASPECT_RATIO;
  const copies = Math.max(1, Math.ceil(screenWidth / copyWidth));

  return (
    <View
      style={[styles.band, { height }, style]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="border-band"
    >
      {Array.from({ length: copies }, (_, i) => (
        <Image
          key={i}
          source={brand.borderBand}
          style={{ width: copyWidth, height }}
          resizeMode="stretch"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', width: '100%', overflow: 'hidden' },
});
