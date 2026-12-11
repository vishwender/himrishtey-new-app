// Semantic colour tokens used by every screen and component.
// Do not put raw hex values here: edit src/theme/brand.js instead.
import brand from './brand';
import { mix, withAlpha } from './colorUtils';

const colors = {
  primary: brand.primary,
  primaryPressed: mix(brand.primary, '#000000', 0.22),
  primarySoft: mix(brand.primary, '#ffffff', 0.88),
  onPrimary: '#ffffff',

  secondary: brand.secondary,
  onSecondary: '#ffffff',

  accent: brand.accent,
  accentSoft: mix(brand.accent, '#ffffff', 0.84),

  background: brand.page,
  surface: brand.surface,
  surfaceSoft: brand.surfaceSoft,
  border: brand.border,
  divider: mix(brand.border, brand.primary, 0.18),

  text: brand.text,
  heading: brand.secondary,
  textSecondary: brand.textMuted,

  error: brand.error,
  // Light red fill behind a field that has an error.
  errorSoft: mix(brand.error, '#ffffff', 0.92),
  success: brand.success,

  shadow: withAlpha(mix(brand.primary, '#000000', 0.5), 0.12),
  // Dims the screen behind sheets and dialogs.
  scrim: withAlpha(brand.text, 0.45),
  white: '#ffffff',
};

export default colors;
