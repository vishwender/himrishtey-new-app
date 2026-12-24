// One colour per icon, so the same icon looks the same on every screen
// (e.g. MapPin is always crimson). Each icon is mapped to what it means,
// and each meaning has its own colour from brand.iconPalette (location
// crimson, education blue, wallet dark gold, verified green, danger red,
// …). Look an icon up with iconColor(Icon) (its colour) or iconTone(Icon)
// ({color, soft}: soft is the pale tint of the square behind it). Lucide
// icons carry their name as displayName ('MapPin'), so the icon itself is
// the key.
//
// Not covered, by design: icons inside buttons, text fields, checkboxes
// and tabs follow that component's state (Discover's categories and
// Search's modes use their icon's colour until selected); empty-photo placeholders use
// `placeholder`, arrows `navigation`, the X of pop-ups `close`, and the
// header's own controls (bell, menu arrow, back arrow) `chrome`.
import brand from './brand';
import colors from './colors';
import { mix } from './colorUtils';

// Meaning → {color, soft}.
export const ICON_TONES = Object.fromEntries(
  Object.entries(brand.iconPalette).map(([meaning, color]) => [
    meaning,
    { color, soft: mix(color, '#ffffff', 0.88) },
  ]),
);

// Icon name (Lucide displayName) → meaning.
export const ICON_GROUPS = {
  MapPin: 'location',
  GraduationCap: 'education',
  Briefcase: 'profession',
  Ruler: 'height',
  Heart: 'like',
  Send: 'interest',
  Inbox: 'interest',
  Bookmark: 'shortlist',
  Eye: 'views',
  EyeOff: 'views',
  IdCard: 'profileId',
  Hash: 'profileId',
  Clock: 'recent',
  Search: 'search',
  SlidersHorizontal: 'filters',
  Camera: 'photo',
  Image: 'photo',
  ImagePlus: 'photo',
  Users: 'family',
  UsersRound: 'family',
  HeartHandshake: 'family',
  Sparkles: 'religion',
  MoonStar: 'astro',
  CalendarDays: 'astro',
  Leaf: 'lifestyle',
  User: 'person',
  UserRound: 'person',
  Pencil: 'edit',
  Phone: 'phone',
  PhoneCall: 'contact',
  Mail: 'contact',
  MessageCircle: 'contact',
  MessageSquare: 'contact',
  LockOpen: 'contact',
  Settings: 'settings',
  Share2: 'share',
  Info: 'help',
  BellRing: 'help',
  LifeBuoy: 'help',
  Lock: 'security',
  KeyRound: 'security',
  Shield: 'privacy',
  ShieldCheck: 'childSafety',
  FileText: 'policy',
  Scale: 'policy',
  Smartphone: 'aboutApp',
  RotateCcw: 'refund',
  Star: 'rate',
  Wallet: 'wallet',
  Crown: 'membership',
  Layers: 'membership',
  CalendarClock: 'membership',
  Columns3: 'membership',
  Ticket: 'tierFree',
  Award: 'tierNormal',
  Gem: 'tierPremiumPlus',
  Gift: 'gift',
  BadgeCheck: 'verified',
  // Compare Plans: a service a membership includes, or does not.
  CircleCheck: 'verified',
  CircleX: 'danger',
  LogOut: 'danger',
  Trash2: 'danger',
  Flag: 'danger',
  BookmarkX: 'danger',
};

function iconName(icon) {
  return typeof icon === 'string' ? icon : icon?.displayName;
}

// {color, soft} for an icon; an icon not listed gets the brand crimson.
export function iconTone(icon) {
  return ICON_TONES[ICON_GROUPS[iconName(icon)]] || ICON_TONES.location;
}

export function iconColor(icon) {
  return iconTone(icon).color;
}

// Line thickness, on Lucide's 24-unit grid. `regular` is every icon's
// default (LucideProvider in App.jsx); `small` keeps icons under 17 dp and
// those beside button text clear; `selected` is the open bottom tab.
export const ICON_STROKE = { regular: 1.75, small: 2, selected: 2.25 };

// Roles that are not about what an icon means.
export const ICON_ROLES = {
  // Empty-photo person icons.
  placeholder: colors.textSecondary,
  // Row arrows and accordion arrows.
  navigation: colors.textSecondary,
  // The X that closes a pop-up.
  close: colors.primary,
  // The header's own controls: bell, menu arrow, back arrow.
  chrome: colors.text,
  // An icon on something not available yet ("Coming soon").
  disabled: colors.textSecondary,
};
