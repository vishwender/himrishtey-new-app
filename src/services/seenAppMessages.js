import AsyncStorage from '@react-native-async-storage/async-storage';

// Which staff messages (getAppMessages) a member has seen, kept on the phone
// per account, so each shows once. Ids only.
const SEEN_LIMIT = 50;

const storageKey = memberId => `seenAppMessages:${memberId}`;

// Where a message's button goes: the API's target → this app's screen
// (the backend's AppMessage::BUTTONS). A target not listed here, from a
// newer backend, shows no button.
export const MESSAGE_ROUTES = {
  membership_plans: 'MembershipPlans',
  wallet: 'Wallet',
  edit_profile: 'EditProfile',
  my_photos: 'MyPhotos',
};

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
// `seen`, as {id, title, message, imageUrl, button}
// (button: {label, route} or null); null when there is none.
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
        button: messageButton(found.button, text),
      }
    : null;
}

function messageButton(button, text) {
  const label = text(button?.label);
  const route = Object.hasOwn(MESSAGE_ROUTES, button?.target)
    ? MESSAGE_ROUTES[button.target]
    : null;
  return label && route ? { label, route } : null;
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
