import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  UNREAD_LIMIT,
  UNREAD_STORAGE_KEY,
  addUnread,
  clearUnread,
  loadUnread,
  markUnreadRead,
  parseUnread,
  removeUnread,
  saveUnreadMessage,
  subscribeUnread,
  timeAgo,
  unreadFromMessage,
} from '../src/services/unreadNotifications';

const NOW = Date.parse('2026-12-17T10:00:00Z');

const message = (id, extra = {}) => ({
  messageId: id,
  sentTime: NOW,
  notification: {
    title: 'New interest',
    body: 'HIM10002 sent you an interest.',
  },
  data: { type: 'interest_received', profile_id: 'HIM10002' },
  ...extra,
});

const entry = (id, minutesAgo = 0) => ({
  id,
  type: 'profile_liked',
  title: 'New like',
  body: 'Someone liked your profile.',
  profileId: 'HIM1',
  receivedAt: new Date(NOW - minutesAgo * 60000).toISOString(),
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

test('unreadFromMessage keeps what the bell shows and opens', () => {
  expect(unreadFromMessage(message('m1'), 0)).toEqual({
    id: 'm1',
    type: 'interest_received',
    title: 'New interest',
    body: 'HIM10002 sent you an interest.',
    profileId: 'HIM10002',
    receivedAt: '2026-12-17T10:00:00.000Z',
  });
  // Data-only text, and the arrival time when Firebase sends none.
  expect(
    unreadFromMessage(
      { messageId: 'm2', data: { title: 'Hi', body: 'There' } },
      NOW,
    ),
  ).toMatchObject({ title: 'Hi', body: 'There', type: '', profileId: '' });
  // No id or nothing to show.
  expect(unreadFromMessage(message(''))).toBeNull();
  expect(
    unreadFromMessage({ messageId: 'm3', data: { type: 'low_wallet' } }),
  ).toBeNull();
});

test('addUnread is newest first, one per id, and capped', () => {
  const list = addUnread(addUnread([], entry('a', 10)), entry('b', 5));
  expect(list.map(item => item.id)).toEqual(['b', 'a']);
  // An older arrival goes below; the same id is not repeated.
  expect(addUnread(list, entry('c', 20)).map(item => item.id)).toEqual([
    'b',
    'a',
    'c',
  ]);
  expect(addUnread(list, entry('a', 1)).map(item => item.id)).toEqual([
    'a',
    'b',
  ]);
  // Invalid entries are ignored.
  expect(addUnread(list, { id: '', receivedAt: 'x' })).toBe(list);

  let full = [];
  for (let i = 0; i < UNREAD_LIMIT + 5; i += 1) {
    full = addUnread(full, entry(`n${i}`, UNREAD_LIMIT + 5 - i));
  }
  expect(full).toHaveLength(UNREAD_LIMIT);
  expect(full[0].id).toBe(`n${UNREAD_LIMIT + 4}`);
  expect(full.some(item => item.id === 'n0')).toBe(false);

  expect(removeUnread(list, 'a').map(item => item.id)).toEqual(['b']);
});

test('parseUnread drops anything unreadable', () => {
  expect(parseUnread(null)).toEqual([]);
  expect(parseUnread('not json')).toEqual([]);
  expect(parseUnread('{"id":"a"}')).toEqual([]);
  expect(parseUnread(JSON.stringify([entry('a'), { id: 'b' }, null]))).toEqual([
    entry('a'),
  ]);
});

test('timeAgo', () => {
  const at = minutes => new Date(NOW - minutes * 60000).toISOString();
  expect(timeAgo(at(0), NOW)).toBe('Just now');
  expect(timeAgo(at(5), NOW)).toBe('5 min ago');
  expect(timeAgo(at(180), NOW)).toBe('3 h ago');
  expect(timeAgo(at(60 * 24 * 2), NOW)).toBe('2 d ago');
  expect(timeAgo('2026-12-05T10:00:00Z', NOW)).toBe('5 Dec 2026');
  expect(timeAgo('nonsense', NOW)).toBe('');
});

test('saved pushes stay until read, and listeners hear each change', async () => {
  const heard = [];
  const stop = subscribeUnread(list => heard.push(list.map(i => i.id)));

  await saveUnreadMessage(message('m1', { sentTime: NOW - 60000 }));
  await saveUnreadMessage(message('m2'));
  // The same push twice, and one with nothing to show, change nothing.
  await saveUnreadMessage(message('m2'));
  await saveUnreadMessage({ messageId: 'm3', data: {} });
  expect((await loadUnread()).map(item => item.id)).toEqual(['m2', 'm1']);

  await markUnreadRead('m2');
  // Unknown ids are ignored.
  await markUnreadRead('missing');
  await markUnreadRead(undefined);
  expect((await loadUnread()).map(item => item.id)).toEqual(['m1']);

  await clearUnread();
  expect(await loadUnread()).toEqual([]);
  expect(await AsyncStorage.getItem(UNREAD_STORAGE_KEY)).toBe('[]');

  expect(heard).toEqual([['m1'], ['m2', 'm1'], ['m2', 'm1'], ['m1'], []]);
  stop();
});
