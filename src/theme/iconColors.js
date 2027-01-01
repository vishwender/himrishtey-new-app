// One colour per icon, so the same icon looks the same on every screen
// (e.g. MapPin is always crimson), from a small palette, brand.iconPalette,
// so a colour means something: crimson for people, indigo for details and
// tools, gold for money and saved things, green for verified, red for
// danger, and the membership tiers' own colours. Look an icon up with
// iconColor(Icon) (its colour) or iconTone(Icon) ({color, soft}: soft is the
// pale tint of the square behind it). Lucide icons carry their name as
// displayName ('MapPin'), so the icon itself is the key.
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
  // People and interest in them.
  MapPin: 'people',
  Heart: 'people',
  Send: 'people',
  Inbox: 'people',
  User: 'people',
  UserRound: 'people',
  Users: 'people',
  UsersRound: 'people',
  HeartHandshake: 'people',
  Camera: 'people',
  Image: 'people',
  ImagePlus: 'people',
  // Details, tools and help.
  GraduationCap: 'info',
  Briefcase: 'info',
  Ruler: 'info',
  Sparkles: 'info',
  MoonStar: 'info',
  CalendarDays: 'info',
  Leaf: 'info',
  IdCard: 'info',
  Hash: 'info',
  Eye: 'info',
  EyeOff: 'info',
  Clock: 'info',
  Search: 'info',
  SlidersHorizontal: 'info',
  Pencil: 'info',
  Phone: 'info',
  PhoneCall: 'info',
  Mail: 'info',
  MessageCircle: 'info',
  MessageSquare: 'info',
  LockOpen: 'info',
  Settings: 'info',
  Share2: 'info',
  Info: 'info',
  BellRing: 'info',
  LifeBuoy: 'info',
  Lock: 'info',
  KeyRound: 'info',
  Shield: 'info',
  ShieldCheck: 'info',
  FileText: 'info',
  Scale: 'info',
  Smartphone: 'info',
  RotateCcw: 'info',
  // Money, membership and what is saved.
  Wallet: 'value',
  Crown: 'value',
  Layers: 'value',
  CalendarClock: 'value',
  Columns3: 'value',
  Gift: 'value',
  Star: 'value',
  Bookmark: 'value',
  // Membership tiers (Premium, a Crown, is gold).
  Ticket: 'tierFree',
  Award: 'tierNormal',
  Gem: 'tierPremiumPlus',
  // Verified; on Compare Plans, a service a membership includes.
  BadgeCheck: 'verified',
  CircleCheck: 'verified',
  // Danger; on Compare Plans, a service not included.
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
  return ICON_TONES[ICON_GROUPS[iconName(icon)]] || ICON_TONES.people;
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
