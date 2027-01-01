import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadSeen,
  markSeen,
  nextMessage,
  parseSeen,
} from '../src/services/seenAppMessages';

test('unreadable storage counts as none seen', () => {
  expect(parseSeen(null)).toEqual([]);
  expect(parseSeen('{oops')).toEqual([]);
  expect(parseSeen('{"a":1}')).toEqual([]);
  expect(parseSeen('[1,"2"]')).toEqual(['1', '2']);
});

test('picks the newest message not seen yet, with something to show', () => {
  const messages = [
    { id: 9, title: ' ', message: '' },
    { id: 8, title: 'Seen', message: 'x' },
    { id: 7, title: ' New ', message: ' Hi ', image_url: 'https://a.b/c.png' },
    { id: 6, title: 'Older', message: 'x' },
  ];
  expect(nextMessage(messages, ['8'])).toEqual({
    id: '7',
    title: 'New',
    message: 'Hi',
    imageUrl: 'https://a.b/c.png',
    button: null,
  });
  expect(nextMessage(messages, ['8', '7', '6'])).toBeNull();
  expect(
    nextMessage([{ id: 1, title: 'A', image_url: 'http://a.b/c.png' }], [])
      .imageUrl,
  ).toBeNull();
});

test('a button needs text and a screen this app knows', () => {
  const button = value =>
    nextMessage([{ id: 1, title: 'A', button: value }], []).button;
  expect(button({ target: 'wallet', label: ' Add Money ' })).toEqual({
    label: 'Add Money',
    route: 'Wallet',
  });
  expect(button({ target: 'wallet', label: ' ' })).toBeNull();
  expect(button({ target: 'something_new', label: 'Go' })).toBeNull();
  expect(button({ target: 'toString', label: 'Go' })).toBeNull();
  expect(button(undefined)).toBeNull();
});

test('keeps each member’s seen ids apart, once each, at most 50', async () => {
  await markSeen(1, 5);
  await markSeen(1, 5);
  await markSeen(2, 6);
  expect(await loadSeen(1)).toEqual(['5']);
  expect(await loadSeen(2)).toEqual(['6']);
  await AsyncStorage.setItem(
    'seenAppMessages:3',
    JSON.stringify(Array.from({ length: 50 }, (_, i) => String(i))),
  );
  await markSeen(3, 99);
  const seen = await loadSeen(3);
  expect(seen).toHaveLength(50);
  expect(seen[0]).toBe('99');
});
