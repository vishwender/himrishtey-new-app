import { MapPin, Share2, Wallet } from 'lucide-react-native';

import {
  ICON_GROUPS,
  ICON_ROLES,
  ICON_TONES,
  brand,
  colors,
  iconColor,
  iconTone,
} from '../src/theme';

function contrast(hex) {
  const lum = value => {
    const channels = [1, 3, 5].map(
      i => parseInt(value.slice(i, i + 2), 16) / 255,
    );
    const [r, g, b] = channels.map(c =>
      c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return 1.05 / (lum(hex) + 0.05);
}

test('every meaning has a palette colour readable on white (3:1)', () => {
  Object.entries(brand.iconPalette).forEach(([meaning, color]) => {
    expect([meaning, contrast(color) >= 3]).toEqual([meaning, true]);
    expect(ICON_TONES[meaning].color).toBe(color);
  });
});

test('every listed icon maps to a meaning in the palette', () => {
  Object.entries(ICON_GROUPS).forEach(([icon, meaning]) => {
    expect([icon, Boolean(ICON_TONES[meaning])]).toEqual([icon, true]);
  });
  const tokens = Object.values(colors);
  Object.values(ICON_ROLES).forEach(color => expect(tokens).toContain(color));
});

test('an icon has one colour, looked up by the icon or its name', () => {
  expect(iconColor(MapPin)).toBe(brand.iconPalette.location);
  expect(iconColor('MapPin')).toBe(brand.iconPalette.location);
  expect(iconColor(Share2)).toBe(brand.iconPalette.share);
  expect(iconColor(Wallet)).toBe(brand.iconPalette.wallet);
  expect(iconColor('LogOut')).toBe(brand.iconPalette.danger);
  expect(iconColor('BadgeCheck')).toBe(brand.iconPalette.verified);
  // The square behind an icon is a pale tint of its own colour.
  expect(iconTone(Wallet).soft).not.toBe(iconTone(Wallet).color);
  // An icon not listed gets the brand crimson.
  expect(iconColor('SomethingNew')).toBe(brand.iconPalette.location);
  expect(iconColor(undefined)).toBe(brand.iconPalette.location);
});
