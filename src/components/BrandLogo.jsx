import React from 'react';
import { Image, useWindowDimensions } from 'react-native';

import { brand } from '../theme';

// Logo artwork is 1017x314; size it from the screen, capped for tablets.
export function useLogoSize() {
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.min(screenWidth * 0.7, 320);
  return { width, height: (width * 314) / 1017 };
}

export default function BrandLogo({ style, ...imageProps }) {
  const size = useLogoSize();
  return (
    <Image
      source={brand.logo}
      style={[size, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={brand.name}
      {...imageProps}
    />
  );
}
