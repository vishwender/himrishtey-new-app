import React from 'react';
import { Path } from 'react-native-svg';

import { ICON_GROUPS, iconColor, withAlpha } from '../theme';

// How strongly the icon's own colour fills it. See-through rather than a
// solid tint, so it never hides the icon's lines where its shapes overlap.
const FILL_ALPHA = 0.22;

// Lucide icons are drawn as lines, and filling these ones looks wrong (an
// arc closes into a blob, or the fill cuts across): they stay outlines.
const OUTLINE_ONLY = new Set([
  'EyeOff',
  'Hash',
  'RotateCcw',
  'SlidersHorizontal',
]);

// These have gaps in their outline, so filling it leaves a slanted edge:
// their fill is drawn separately, on Lucide's 24 × 24 grid.
const FILL_SHAPES = {
  Wallet:
    'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z',
  CalendarClock:
    'M5 4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5A8.7 8.7 0 0 1 21 10V6a2 2 0 0 0-2-2ZM16 10a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z',
  ImagePlus:
    'M5 3h9v5a2 2 0 0 0 2 2h5v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
};

// A Lucide icon in the app's two-tone style: its outline in its own colour
// (iconColors) over a pale fill of the same colour. For icons that carry a
// meaning at 17 dp or more (rows, tinted squares, card titles, menus);
// smaller ones, arrows and icons inside buttons and fields are plain
// outlines. `filled` makes it solid (an "on" state); `color` replaces its
// own colour. An icon not listed in ICON_GROUPS is drawn as an outline.
export default function DuotoneIcon({
  icon: Icon,
  color = iconColor(Icon),
  filled = false,
  ...rest
}) {
  const name = Icon.displayName;
  if (filled) {
    return <Icon color={color} fill={color} {...rest} />;
  }
  if (!ICON_GROUPS[name] || OUTLINE_ONLY.has(name)) {
    return <Icon color={color} fill="none" {...rest} />;
  }
  const tint = withAlpha(color, FILL_ALPHA);
  const shape = FILL_SHAPES[name];
  if (shape) {
    return (
      <Icon color={color} fill="none" {...rest}>
        <Path d={shape} fill={tint} stroke="none" />
      </Icon>
    );
  }
  return <Icon color={color} fill={tint} {...rest} />;
}
