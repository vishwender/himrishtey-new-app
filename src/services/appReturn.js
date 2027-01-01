import { AppState } from 'react-native';

// Coming back to the app counts as opening it again after this long away
// (not after picking a photo, paying or answering a call).
export const REOPEN_AFTER = 30 * 60 * 1000;

// Calls `listener(reopened)` each time the app returns to the foreground:
// `reopened` is true after REOPEN_AFTER away. Returns the unsubscribe.
export function subscribeReturn(listener) {
  let leftAt = null;
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'background') {
      leftAt = Date.now();
    } else if (state === 'active' && leftAt !== null) {
      const away = Date.now() - leftAt;
      leftAt = null;
      listener(away >= REOPEN_AFTER);
    }
  });
  return () => subscription.remove();
}
