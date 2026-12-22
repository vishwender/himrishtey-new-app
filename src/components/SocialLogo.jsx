import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../theme';

// A social platform's logo (brand.social's `key`), drawn as on himrishtey.com's
// footer, in the colour given (the platform's own, from brand.social; also
// `whatsapp`, in brand.whatsapp, on the Account tab's manager card). Lucide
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
    case 'whatsapp':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            fill={color}
            d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"
          />
        </Svg>
      );
    default:
      return null;
  }
}
