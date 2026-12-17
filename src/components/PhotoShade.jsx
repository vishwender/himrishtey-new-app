import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '../theme';

// A dark gradient (colors.photoShade) over the lower part of a member photo,
// so white text drawn on it reads on light and busy photos alike. `height`
// is how much of the photo it covers (default 70%).
// It eases in, since a straight ramp from clear shows a line where it
// starts: [offset, opacity] from its top to the photo's bottom.
export const SHADE_STOPS = [
  [0, 0],
  [0.15, 0.06],
  [0.3, 0.22],
  [0.45, 0.5],
  [0.6, 0.72],
  [0.8, 0.88],
  [1, 0.93],
];

// Shadow for white text over the shade.
export const photoTextShadow = {
  textShadowColor: colors.photoShade,
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
};

// `position="top"` draws it along the photo's top edge instead, lighter
// (TOP_STRENGTH), behind the status bar and the back button.
const TOP_STRENGTH = 0.6;

export default function PhotoShade({ height = '70%', position = 'bottom' }) {
  const top = position === 'top';
  const stops = top
    ? SHADE_STOPS.map(([offset, opacity]) => [offset, opacity * TOP_STRENGTH])
    : SHADE_STOPS;
  // Drawn at its measured size: react-native-svg with a percentage size
  // drew a hard edge at its top.
  const [size, setSize] = useState(null);
  const id = `photoShade${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View
      style={[styles.shade, top ? styles.top : styles.bottom, { height }]}
      pointerEvents="none"
      onLayout={event => {
        const { width, height: h } = event.nativeEvent.layout;
        setSize({ width: Math.ceil(width) + 1, height: Math.ceil(h) });
      }}
    >
      {size ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient
              id={id}
              x1="0"
              y1={top ? '1' : '0'}
              x2="0"
              y2={top ? '0' : '1'}
            >
              {stops.map(([offset, opacity]) => (
                <Stop
                  key={offset}
                  offset={offset}
                  stopColor={colors.photoShade}
                  stopOpacity={opacity}
                />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  bottom: { bottom: 0 },
  top: { top: 0 },
});
