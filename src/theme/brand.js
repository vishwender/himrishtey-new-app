// THE ONE FILE TO EDIT TO RETHEME THE APP.
//
// Values match himrishtey.com: the brand colours come from the website's
// config/site.php (primary_color, secondary_color, accent_color) and the
// neutrals from resources/css/site-theme.css. Everything else in src/theme
// is derived from these, so screens and components never need editing.

const brand = {
  name: 'HimRishtey',
  logo: require('../assets/images/logo.png'),
  // Behind the logo on the splash and LoadingScreen: the Himachal map with
  // faded town names around it (1240x2660, transparent background, larger
  // than the screen), drawn by scripts/make-splash-map.py, which also writes
  // Android's own copy.
  splashMap: require('../assets/images/splash-map.webp'),
  // The spinner of the splash screen and of whole screens still loading: a
  // Himachali topi with borderBand around it, 24 frames of a quarter turn
  // (see TopiSpinner), drawn from the band by scripts/make-topi-spinner.py:
  // rerun it if the band changes.
  topiSpinner: require('../assets/images/topi-spinner.webp'),
  // Embroidered border band shown at the bottom of Welcome
  // (931x128, exactly 4 repeats of the pattern so copies tile seamlessly;
  // transparent edges). See BorderBand.
  borderBand: require('../assets/images/border-band.png'),
  // Discover header background (1440x747 JPEG): sky extended at the top so
  // the mountains start below the header buttons; mountains and houses below.
  // components/bannerSize.js holds its shape and where the mountains start:
  // update it there if the image changes.
  headerBanner: require('../assets/images/header-banner.jpg'),
  // Shown for a member with no photo, by gender (600x600 PNGs with
  // transparent backgrounds, drawn on surfaceSoft). See MemberPlaceholder.
  memberPlaceholders: {
    male: require('../assets/images/boy.png'),
    female: require('../assets/images/girl.png'),
  },

  // Website pages linked from the app (opened in the phone's browser).
  links: {
    terms: 'https://himrishtey.com/terms-and-conditions',
    privacy: 'https://himrishtey.com/privacy-policy',
    // The live Play Store listing (com.app.himrishtey, today the Flutter
    // app), used by Settings' Rate and Share. This app ships as an update
    // to that listing.
    playStore:
      'https://play.google.com/store/apps/details?id=com.app.himrishtey',
  },

  // WhatsApp's own green, for its logo on the Account tab's Chat on WhatsApp
  // button (another company's mark, an exception to the icon palette, as the
  // social logos below).
  whatsapp: '#25D366',

  // The brand's social media pages, as linked from himrishtey.com's footer,
  // shown on Help & Support (Follow us) in this order. Each logo is drawn in
  // its platform's own colour (the website's), an exception to the icon
  // palette, as these are other companies' marks. (The site's Pinterest icon
  // links to the YouTube channel, so Pinterest is left out.)
  social: [
    {
      key: 'facebook',
      label: 'Facebook',
      url: 'https://www.facebook.com/himrishtey/',
      color: '#1877f2',
    },
    {
      key: 'instagram',
      label: 'Instagram',
      url: 'https://www.instagram.com/himrishtey/',
      color: '#e4405f',
    },
    {
      key: 'youtube',
      label: 'YouTube',
      url: 'https://www.youtube.com/@himrishtey-no.1matrimonial106',
      color: '#ff0000',
    },
    {
      key: 'x',
      label: 'X',
      url: 'https://x.com/HimRishte',
      color: '#000000',
    },
  ],

  // Support contact details, shown on the Contact screen.
  support: {
    address:
      '1st Floor, Manali, Mandi - Pathankot Road\nOpp. Palam Hardware Kalu Ki Hatti\nBag Uparla, Palampur\nHimachal Pradesh 176102',
    phone: '+91 9459170004',
    email: 'himrishtey@gmail.com',
  },

  // Brand colours (hex, #rrggbb).
  primary: '#b92c3d', // crimson: buttons, links, active states
  secondary: '#2f2d5c', // deep indigo: headings, dark sections
  accent: '#f4c86c', // gold: badges, highlights

  // Icon colours, few on purpose so a colour means something (which icon gets
  // which: theme/iconColors.js). Each reads at least 3:1 on white.
  iconPalette: {
    people: '#b92c3d', // crimson (brand): members, location, likes, interests
    info: '#433f8a', // indigo, lighter than `secondary`: details and tools
    value: '#b7791f', // gold: money, membership, offers, rating, shortlist
    verified: '#15803d', // green
    danger: '#dc2626', // red: delete, log out, report
    // The membership tiers' own colours (Premium is gold).
    tierFree: '#047857', // emerald
    tierNormal: '#0369a1', // sapphire
    tierPremiumPlus: '#86198f', // plum
  },

  // Neutrals.
  page: '#fffaf9', // screen background
  surface: '#fffdfd', // cards, inputs, tab bar
  surfaceSoft: '#fff4f7', // tinted panels
  cream: '#fbf3e8', // warm cream panel (Account's relationship manager card)
  creamBorder: '#ecdcc4', // its light tan outline
  border: '#f2dfe7',
  text: '#20171e',
  textMuted: '#645962',
  error: '#c62828',
  success: '#2e7d32',

  // Font files in android/app/src/main/assets/fonts (name without .ttf).
  // To change the font, add its files there, update these names and rebuild.
  fonts: {
    regular: 'Inter-Regular',
    medium: 'Inter-Medium',
    semibold: 'Inter-SemiBold',
    bold: 'Inter-Bold',
    // Display headlines (Welcome screen): an italic serif. Google Fonts'
    // static SemiBold Italic instance; licence in PlayfairDisplay-OFL.txt.
    display: 'PlayfairDisplay-SemiBoldItalic',
  },
};

export default brand;
