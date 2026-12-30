import { colors } from '../../theme';

// The bottom tab bar's height above the phone's own navigation buttons
// (React Navigation's default).
export const TAB_BAR_HEIGHT = 49;

// The tab bar lies over the screens instead of taking room from them, so
// Discover can slide it away without its cards being laid out again
// (HomeScreen). `bottomInset` is the safe area below it.
export const tabBarStyle = bottomInset => ({
  position: 'absolute',
  height: TAB_BAR_HEIGHT + bottomInset,
  backgroundColor: colors.surface,
  borderTopColor: colors.border,
});
