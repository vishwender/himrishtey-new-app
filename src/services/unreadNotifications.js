// Push notifications not read yet, kept on the phone until they are read
// (the API has no notifications feed, and read ones are not kept). Each
// push is saved when it arrives, open or in the background (index.js), and
// removed when it is opened from the bell, tapped in Android's tray or
// marked read; the list is cleared on sign out. Only unread pushes are
// stored: type, title, text, profile ID and time, never tokens.
// The pure helpers are unit-tested.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const UNREAD_STORAGE_KEY = 'unreadPushes';
export const UNREAD_LIMIT = 50;

// A saved entry from a Firebase message, or null when it has no id or
// nothing to show: {id, type, title, body, profileId, receivedAt (ISO)}.
export function unreadFromMessage(message, now = Date.now()) {
  const id = String(message?.messageId ?? '').trim();
  const data = message?.data || {};
  const title = String(message?.notification?.title || data.title || '');
  const body = String(message?.notification?.body || data.body || '');
  if (!id || (!title.trim() && !body.trim())) {
    return null;
  }
  const sent = Number(message?.sentTime);
  return {
    id,
    type: String(data.type ?? '').trim(),
    title: title.trim(),
    body: body.trim(),
    profileId: String(data.profile_id ?? '').trim(),
    receivedAt: new Date(sent > 0 ? sent : now).toISOString(),
  };
}

function isEntry(entry) {
  return (
    entry &&
    typeof entry.id === 'string' &&
    entry.id !== '' &&
    !Number.isNaN(Date.parse(entry.receivedAt))
  );
}

// Newest first, one per id, at most UNREAD_LIMIT.
export function addUnread(list, entry) {
  if (!isEntry(entry)) {
    return list;
  }
  return [entry, ...list.filter(item => item.id !== entry.id)]
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt))
    .slice(0, UNREAD_LIMIT);
}

export function removeUnread(list, id) {
  return list.filter(item => item.id !== id);
}

// The stored text as a list; anything unreadable is dropped.
export function parseUnread(text) {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isEntry) : [];
  } catch {
    return [];
  }
}

// When a notification arrived: "Just now", "5 min ago", "3 h ago",
// "2 d ago", then the date ("5 Dec 2026").
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export function timeAgo(iso, now = Date.now()) {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) {
    return '';
  }
  const minutes = Math.floor((now - time) / 60000);
  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} d ago`;
  }
  const date = new Date(time);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// Storage. Changes run one at a time and tell the listeners (the bell)
// the new list.
const listeners = new Set();
let queue = Promise.resolve();

export function subscribeUnread(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function loadUnread() {
  try {
    return parseUnread(await AsyncStorage.getItem(UNREAD_STORAGE_KEY));
  } catch {
    return [];
  }
}

function update(change) {
  const task = queue.then(async () => {
    const list = await loadUnread();
    const next = change(list);
    if (next === list) {
      return list;
    }
    await AsyncStorage.setItem(UNREAD_STORAGE_KEY, JSON.stringify(next));
    listeners.forEach(listener => listener(next));
    return next;
  });
  queue = task.catch(() => {});
  return task;
}

// Saves a Firebase message that arrived; ignores one with nothing to show.
export function saveUnreadMessage(message) {
  const entry = unreadFromMessage(message);
  return entry ? update(list => addUnread(list, entry)) : queue;
}

export function markUnreadRead(id) {
  const key = String(id ?? '').trim();
  return key
    ? update(list =>
        list.some(item => item.id === key) ? removeUnread(list, key) : list,
      )
    : queue;
}

export function clearUnread() {
  return update(list => (list.length ? [] : list));
}
