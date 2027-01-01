import AsyncStorage from '@react-native-async-storage/async-storage';

// Which staff messages (getAppMessages) a member has seen, kept on the phone
// per account, so each shows once. Ids only.
const SEEN_LIMIT = 50;

const storageKey = memberId => `seenAppMessages:${memberId}`;

// Stored JSON → ids; anything unreadable counts as none seen.
export function parseSeen(raw) {
  try {
    const ids = JSON.parse(raw);
    return Array.isArray(ids) ? ids.map(String) : [];
  } catch {
    return [];
  }
}

// The first message (the API sends newest first) with text and not in
// `seen`, as {id, title, message, imageUrl}; null when there is none.
export function nextMessage(messages, seen) {
  const text = value => (typeof value === 'string' ? value.trim() : '');
  const found = messages.find(
    item =>
      item?.id != null &&
      !seen.includes(String(item.id)) &&
      (text(item.title) || text(item.message)),
  );
  return found
    ? {
        id: String(found.id),
        title: text(found.title),
        message: text(found.message),
        imageUrl: /^https:\/\//i.test(text(found.image_url))
          ? text(found.image_url)
          : null,
      }
    : null;
}

export async function loadSeen(memberId) {
  return parseSeen(await AsyncStorage.getItem(storageKey(memberId)));
}

export async function markSeen(memberId, id) {
  const seen = await loadSeen(memberId);
  const key = String(id);
  await AsyncStorage.setItem(
    storageKey(memberId),
    JSON.stringify(
      [key, ...seen.filter(item => item !== key)].slice(0, SEEN_LIMIT),
    ),
  );
}
