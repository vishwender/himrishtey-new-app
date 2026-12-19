// What the Send Interest and Shortlist buttons show and do for a member.
// Pure, unit-tested; shared by Discover, Search, the Activities lists and
// the member profile.
import { isYes } from '../../screens/home/discoverFeed';

// Shown once a member is shortlisted (Discover's Undo bar, a toast
// elsewhere): where the shortlist can be found.
export const SHORTLIST_ADDED_MESSAGE =
  'Profile added to your Shortlisted profiles in Activities.';

// Shown after liking or unliking a profile (a toast): the heart is the only
// sign otherwise, and a second tap unlikes.
export const LIKE_ADDED_MESSAGE =
  'Profile added to Profiles I Liked in Activities.';
export const LIKE_REMOVED_MESSAGE = 'Profile removed from Profiles I Liked.';

// The member's state: the API's fields (discover/profiles sends
// interest_status, interest_id and is_shortlisted; search results send
// none, so they start as not acted on), with this session's changes
// (`override`: {interestStatus, interestId, shortlisted}) on top.
export function memberActionState(member, override = {}) {
  const status = member?.interest_status;
  const has = key => Object.prototype.hasOwnProperty.call(override, key);
  return {
    interestStatus: has('interestStatus')
      ? override.interestStatus
      : status === null || status === undefined || status === ''
      ? null
      : String(status),
    interestId: has('interestId')
      ? override.interestId
      : member?.interest_id ?? null,
    shortlisted: has('shortlisted')
      ? override.shortlisted
      : isYes(member?.is_shortlisted),
  };
}

// The interest button for an interest status (null: none sent; '0'
// pending, '1' accepted, '2' rejected). action: 'send' | 'cancel' | null
// (nothing to do).
export function interestAction(status) {
  if (status === null || status === undefined) {
    return { label: 'Send Interest', action: 'send' };
  }
  switch (String(status)) {
    case '0':
      return { label: 'Cancel Interest', action: 'cancel' };
    case '1':
      return { label: 'Accepted', action: null };
    case '2':
      return { label: 'Interest Rejected', action: null };
    default:
      return { label: 'Interest Sent', action: null };
  }
}

// The shortlist button: Shortlist adds, Shortlisted removes.
export function shortlistAction(shortlisted) {
  return shortlisted
    ? { label: 'Shortlisted', action: 'remove' }
    : { label: 'Shortlist', action: 'add' };
}
