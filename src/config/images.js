import { API_CONFIG } from './env';
import brand from '../theme/brand';

// Member photos are served by the website, beside the API:
// https://<host>/photos/photo/<filename>
const PHOTO_BASE_URL = `${API_CONFIG.baseURL.replace(
  /\/api\/v1\/?$/,
  '',
)}/photos/photo/`;

// URL for a member's `photo` value, or null when there is none. Accepts a
// bare filename (the usual case) or a full https URL; anything that looks
// like a path is rejected.
export function memberPhotoUrl(photo) {
  if (typeof photo !== 'string') {
    return null;
  }
  const filename = photo.trim();
  if (!filename) {
    return null;
  }
  if (/^https:\/\//i.test(filename)) {
    return filename;
  }
  if (
    filename.includes('/') ||
    filename.includes('\\') ||
    filename === '.' ||
    filename === '..'
  ) {
    return null;
  }
  return PHOTO_BASE_URL + encodeURIComponent(filename);
}

// The brand's drawing for a member with no photo: brand.memberPlaceholders'
// male or female image from the member's `gender` (any case, spaces ignored),
// or null when the gender is missing or unknown (callers show an icon).
export function memberPlaceholder(gender) {
  const key = typeof gender === 'string' ? gender.trim().toLowerCase() : '';
  return Object.hasOwn(brand.memberPlaceholders, key)
    ? brand.memberPlaceholders[key]
    : null;
}

// How strongly a blurred member photo is blurred (Image's blurRadius).
export const PHOTO_BLUR_RADIUS = 25;

// Whether another member asked for their photo to be shown blurred: the
// API's photo_blurred (their "Blur My Photos" setting). The app draws the
// photo blurred; the member's own screens always show it clearly.
export function isPhotoBlurred(member) {
  return member?.photo_blurred === true;
}

// Image's blurRadius for a member's photo: PHOTO_BLUR_RADIUS when it is
// blurred, otherwise undefined (no blur).
export function photoBlurRadius(member) {
  return isPhotoBlurred(member) ? PHOTO_BLUR_RADIUS : undefined;
}
