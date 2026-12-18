// Lets the member profile step to the next profile of the list it was
// opened from (a Discover tab, Search results, an Activities list). A list
// screen registers a source under a key and passes only the key to
// MemberProfile (`listKey`), as functions do not belong in navigation
// params. A source is
//   {ids: () => string[], hasMore: () => boolean, loadMore: () => Promise}
// ids are the text profile IDs (HIM12345) in the list's current order.
const sources = new Map();

// Registers `source` under `key`, replacing any earlier one. Returns the
// function that removes it; it does nothing once another source has taken
// the key (a second copy of the same list screen).
export function registerProfileList(key, source) {
  sources.set(key, source);
  return () => {
    if (sources.get(key) === source) {
      sources.delete(key);
    }
  };
}

export function profileList(key) {
  return key ? sources.get(key) || null : null;
}

// The text profile IDs of a list of members, skipping members without one.
export function profileIds(members) {
  return (members || [])
    .map(member => member?.profile_id)
    .filter(id => id !== undefined && id !== null && String(id).trim())
    .map(String);
}

// The profile after `currentId` in `ids`, or null. `snapshot` is the list as
// it was when the current profile opened: when the current profile has left
// the list since (Discover drops a member once you send an interest or
// shortlist), the next is the first later one in the snapshot still listed,
// then the first listed one the snapshot did not have (a page loaded since).
export function nextProfileId(ids, currentId, snapshot = []) {
  const current = String(currentId ?? '');
  const list = ids || [];
  const index = list.indexOf(current);
  if (index >= 0) {
    return list[index + 1] ?? null;
  }
  const before = snapshot || [];
  const at = before.indexOf(current);
  if (at < 0) {
    return null;
  }
  const listed = new Set(list);
  const later = before.slice(at + 1).find(id => listed.has(id));
  if (later) {
    return later;
  }
  const known = new Set(before);
  return list.find(id => !known.has(id)) ?? null;
}

// A sideways swipe must move SWIPE_START to be taken from the page's
// scrolling, and be clearly more sideways than up or down.
export const SWIPE_START = 24;
const SWIPE_DISTANCE = 80;
const SWIPE_SPEED = 0.5;

// Whether a moving finger is a sideways swipe (PanResponder's gesture
// state: dx, dy).
export function isSideways({ dx, dy }) {
  return Math.abs(dx) > SWIPE_START && Math.abs(dx) > Math.abs(dy) * 2;
}

// What a finished sideways swipe does: 'next' (to the left), 'previous'
// (to the right), or null when it was too short and slow.
export function swipeStep({ dx, vx }) {
  if (Math.abs(dx) <= SWIPE_DISTANCE && Math.abs(vx) <= SWIPE_SPEED) {
    return null;
  }
  return dx < 0 ? 'next' : 'previous';
}

// The profile before `currentId` in `ids`, or null. When the current
// profile has left the list since it opened, the previous is the nearest
// earlier one in `snapshot` (the list as it was then) still listed.
export function previousProfileId(ids, currentId, snapshot = []) {
  const current = String(currentId ?? '');
  const list = ids || [];
  const index = list.indexOf(current);
  if (index >= 0) {
    return index > 0 ? list[index - 1] : null;
  }
  const before = snapshot || [];
  const at = before.indexOf(current);
  if (at < 0) {
    return null;
  }
  const listed = new Set(list);
  return (
    before
      .slice(0, at)
      .reverse()
      .find(id => listed.has(id)) ?? null
  );
}
