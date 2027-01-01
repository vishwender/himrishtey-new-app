import { colors } from '../../theme';

// The bottom tab bar's height above the phone's own navigation buttons: React
// Navigation's default (49) and 8 more below the labels, which otherwise
// touch the screen's edge on phones without a bottom inset.
export const TAB_BAR_HEIGHT = 57;

// The tab bar lies over the screens instead of taking room from them, so
// Discover can slide it away without its cards being laid out again
// (HomeScreen). `bottomInset` is the safe area below it.
export const tabBarStyle = bottomInset => ({
  position: 'absolute',
  height: TAB_BAR_HEIGHT + bottomInset,
  backgroundColor: colors.surface,
  borderTopColor: colors.border,
});
