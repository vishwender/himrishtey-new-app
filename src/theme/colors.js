// Semantic colour tokens used by every screen and component.
// Do not put raw hex values here: edit src/theme/brand.js instead.
import brand from './brand';
import { mix, withAlpha } from './colorUtils';

const colors = {
  primary: brand.primary,
  primaryPressed: mix(brand.primary, '#000000', 0.22),
  primarySoft: mix(brand.primary, '#ffffff', 0.88),
  // Profile ID pill on a primarySoft card: a deeper crimson tint and outline.
  primaryTint: mix(brand.primary, '#ffffff', 0.8),
  primaryTintBorder: mix(brand.primary, '#ffffff', 0.6),
  // The profile ID on primaryTint (5.5:1; the crimson itself is only 4.4:1).
  primaryTintText: mix(brand.primary, '#000000', 0.15),
  onPrimary: '#ffffff',

  secondary: brand.secondary,
  onSecondary: '#ffffff',

  accent: brand.accent,
  accentSoft: mix(brand.accent, '#ffffff', 0.84),
  // Gold text and marks on accentSoft (5.3:1; the accent itself is too pale
  // to read): Profile Highlights' last-seen pill.
  accentText: mix(brand.accent, '#000000', 0.5),

  background: brand.page,
  surface: brand.surface,
  surfaceSoft: brand.surfaceSoft,
  cream: brand.cream,
  creamBorder: brand.creamBorder,
  border: brand.border,
  // Outline of anything filled in or picked (fields, chips, checkboxes, a
  // switch that is off): at least 3:1, where `border` is for cards and lines.
  fieldBorder: mix(brand.border, brand.textMuted, 0.65),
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
  // The icon square on a card filled with `primary` (Activities).
  heroIconFill: withAlpha('#ffffff', 0.16),
  // Text over member photos: white on photoShade, a near-black gradient
  // drawn under it so it reads on any photo (see MemberCard).
  photoShade: mix(brand.text, '#000000', 0.55),
  onPhoto: '#ffffff',
  onPhotoMuted: withAlpha('#ffffff', 0.9),
  // Glass buttons over member photos: a see-through white fill and outline.
  photoGlass: withAlpha('#ffffff', 0.14),
  photoGlassPressed: withAlpha('#ffffff', 0.28),
  photoGlassBorder: withAlpha('#ffffff', 0.6),
  // The member profile's round buttons: see-through black with a white icon,
  // over the photo, and a little darker over the page (its arrows).
  darkGlass: withAlpha('#000000', 0.4),
  darkGlassPage: withAlpha('#000000', 0.5),
  darkGlassPressed: withAlpha('#000000', 0.65),
};

export default colors;
