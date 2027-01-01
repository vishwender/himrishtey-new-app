import colors from './colors';

// Shadow styles, spread into a style: `{...shadows.card}`.
//
// card: the soft shadow under cards (the profile cards' `cardStyle`, also
// under Search's filter cards, Change Password's fields, Welcome's buttons,
// the Login form and the Sign Up and Forgot Password steps; Contact Details,
// the Discover and Search result cards (MemberCard), the notification cards,
// the Report Profile form, the Activities home cards and lists, the Account
// tab's profile and manager cards, Wallet, Membership, Edit Profile hub and form, My Photos (and its
// gallery tiles), Information, Profile Visibility, Delete Account and
// Profile Verification cards, including its OTP step). It uses colors.scrim,
// not colors.shadow: Android lightens elevation shadows on its own, and the
// 12% colors.shadow left them too faint to see on the page colour. The card
// needs an opaque background for Android to draw it.
const shadows = {
  card: {
    shadowColor: colors.scrim,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
};

export default shadows;
