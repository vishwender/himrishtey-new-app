// Lets screens tell each other that the signed-in member acted on another
// member, e.g. the profile view tells the Discover feed to drop a card.
//
// acted: true when the member was shortlisted or sent an interest (hide
// them), false when that was undone (they may show again on refresh, if
// the API no longer reports any interaction).
const listeners = new Set();

export function subscribeMemberActed(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyMemberActed(memberId, acted) {
  const key = String(memberId ?? '');
  if (!key) {
    return;
  }
  listeners.forEach(listener => listener({ memberId: key, acted }));
}
