import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../theme';

// A social platform's logo (brand.social's `key`), drawn as on himrishtey.com's
// footer, in the colour given (the platform's own, from brand.social). Lucide
// has no brand logos, so these are the website's own drawings, on a 24 grid.
export default function SocialLogo({ name, color, size = 26 }) {
  switch (name) {
    case 'facebook':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            fill={color}
            d="M14 8h-2V6c0-.6.4-1 1-1h1V2h-2c-2.2 0-4 1.8-4 4v2H6v3h2v7h3v-7h2l1-3Z"
          />
        </Svg>
      );
    case 'instagram':
      return (
        <Svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={1.8}
        >
          <Rect width={17} height={17} x={3.5} y={3.5} rx={4} />
          <Circle cx={12} cy={12} r={4} />
          <Circle cx={17.5} cy={6.5} r={1} />
        </Svg>
      );
    case 'youtube':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            fill={color}
            d="M20.5 7.2a2.5 2.5 0 0 0-1.8-1.8C17.1 5 12 5 12 5s-5.1 0-6.7.4a2.5 2.5 0 0 0-1.8 1.8A26 26 0 0 0 3 12a26 26 0 0 0 .5 4.8 2.5 2.5 0 0 0 1.8 1.8C6.9 19 12 19 12 19s5.1 0 6.7-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 21 12a26 26 0 0 0-.5-4.8Z"
          />
          <Path fill={colors.surface} d="m10 15 5-3-5-3v6Z" />
        </Svg>
      );
    case 'x':
      return (
        <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 24 24">
          <Path
            fill={color}
            d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.64 7.584H.47l8.6-9.835L0 1.154h7.594l5.243 6.932 6.064-6.933Zm-1.29 19.49h2.039L6.487 3.24H4.3l13.31 17.403Z"
          />
        </Svg>
      );
    default:
      return null;
  }
}
