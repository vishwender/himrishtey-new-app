import { colors, radius, shadows, spacing, typography } from '../theme';

// The white pill of the member cards' badges (MatchBadge and
// ProfileIdBadge): one look and height (26 dp) for both, and a light shadow
// instead of an outline, so they show on pale photos too.
export const photoPill = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
  paddingHorizontal: spacing.sm + 2,
  paddingVertical: spacing.xs,
  borderRadius: radius.pill,
  backgroundColor: colors.surface,
  ...shadows.card,
  elevation: 2,
};

export const photoPillText = {
  ...typography.button,
  fontSize: 13,
  lineHeight: 18,
};
