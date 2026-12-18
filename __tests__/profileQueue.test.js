import {
  isSideways,
  nextProfileId,
  previousProfileId,
  profileIds,
  profileList,
  registerProfileList,
  swipeStep,
} from '../src/services/profileQueue';

const source = () => ({
  ids: () => [],
  hasMore: () => false,
  loadMore: async () => {},
});

test('registers a list under a key and removes it again', () => {
  const list = source();
  const remove = registerProfileList('test:a', list);
  expect(profileList('test:a')).toBe(list);
  remove();
  expect(profileList('test:a')).toBeNull();
  expect(profileList(undefined)).toBeNull();
});

test('an older registration does not remove the one that replaced it', () => {
  const first = source();
  const second = source();
  const removeFirst = registerProfileList('test:b', first);
  const removeSecond = registerProfileList('test:b', second);
  removeFirst();
  expect(profileList('test:b')).toBe(second);
  removeSecond();
  expect(profileList('test:b')).toBeNull();
});

test('profileIds keeps the text profile IDs in order', () => {
  expect(
    profileIds([
      { profile_id: 'HIM1' },
      { profile_id: '' },
      {},
      null,
      { profile_id: 'HIM2' },
    ]),
  ).toEqual(['HIM1', 'HIM2']);
  expect(profileIds(undefined)).toEqual([]);
});

test('the next profile is the one after the current in the list', () => {
  expect(nextProfileId(['A', 'B', 'C'], 'A')).toBe('B');
  expect(nextProfileId(['A', 'B', 'C'], 'C')).toBeNull();
  expect(nextProfileId(['A', 'B'], 'X')).toBeNull();
});

test('when the current profile left the list, the snapshot says where it was', () => {
  // B was dropped (an interest sent), and so was C meanwhile.
  expect(nextProfileId(['A', 'D'], 'B', ['A', 'B', 'C', 'D'])).toBe('D');
  // Nothing later is left from the snapshot: a page loaded since follows.
  expect(nextProfileId(['A', 'E'], 'B', ['A', 'B', 'C'])).toBe('E');
  expect(nextProfileId(['A'], 'B', ['A', 'B'])).toBeNull();
});

test('the previous profile is the one before the current in the list', () => {
  expect(previousProfileId(['A', 'B', 'C'], 'B')).toBe('A');
  expect(previousProfileId(['A', 'B', 'C'], 'A')).toBeNull();
  expect(previousProfileId(['A', 'B'], 'X')).toBeNull();
  // B left the list, and so did A: the nearest earlier one still listed.
  expect(previousProfileId(['Z', 'C'], 'B', ['Z', 'A', 'B', 'C'])).toBe('Z');
  expect(previousProfileId(['C'], 'B', ['A', 'B', 'C'])).toBeNull();
});

test('a clearly sideways move is a swipe', () => {
  expect(isSideways({ dx: -40, dy: 5 })).toBe(true);
  expect(isSideways({ dx: 40, dy: 10 })).toBe(true);
  expect(isSideways({ dx: 10, dy: 0 })).toBe(false);
  expect(isSideways({ dx: 40, dy: 30 })).toBe(false);
});

test('a long or quick swipe left goes next, right goes previous', () => {
  expect(swipeStep({ dx: -120, vx: 0 })).toBe('next');
  expect(swipeStep({ dx: 120, vx: 0 })).toBe('previous');
  expect(swipeStep({ dx: -40, vx: -0.9 })).toBe('next');
  expect(swipeStep({ dx: 40, vx: 0.9 })).toBe('previous');
  expect(swipeStep({ dx: -40, vx: -0.1 })).toBeNull();
});
