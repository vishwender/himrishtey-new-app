// Profile Visibility display. Pure, unit-tested.
//
// GET/PUT profile/visibility send {is_hidden, is_active, is_visible,
// hidden_date, ...}; is_visible is is_active && !is_hidden. A hidden
// profile stays hidden until the member shows it again.
import { membershipDate } from '../membership/membershipFeed';

// {key, label, detail} for the status card. key: 'hidden', 'inactive'
// (not hidden, but the account is not active, so others cannot find it
// either) or 'visible'.
export function visibilityStatus(data) {
  if (data?.is_hidden) {
    const since = membershipDate(data.hidden_date);
    return {
      key: 'hidden',
      label: since === 'Unavailable' ? 'Hidden' : `Hidden since ${since}`,
      detail:
        'Other members cannot find your profile in search or matches until you show it again.',
    };
  }
  if (data && data.is_active === false) {
    return {
      key: 'inactive',
      label: 'Not visible (account inactive)',
      detail:
        'Your profile is not hidden, but your account is not active, so other members cannot find it. Contact support for help.',
    };
  }
  return {
    key: 'visible',
    label: 'Visible',
    detail: 'Other members can find your profile in search and matches.',
  };
}
