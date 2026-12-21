import AsyncStorage from '@react-native-async-storage/async-storage';

import { verifyTopUp } from '../api/walletApi';

// Wallet payments Razorpay reported as paid but the API has not confirmed
// yet, kept on the phone per account (AsyncStorage) so a lost connection or
// a closed app does not lose them. Each is {orderId, paymentId, signature,
// amount, savedAt}: what the API needs to confirm it, and no card details.
// Confirming the same payment twice credits it once.
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

const storageKey = memberId => `pendingTopUps:${memberId}`;

// Stored JSON → the entries still worth trying; unreadable ones dropped.
export function parsePendingTopUps(raw, now = Date.now()) {
  let stored;
  try {
    stored = JSON.parse(raw);
  } catch {
    return [];
  }
  return Array.isArray(stored)
    ? stored.filter(
        item =>
          item?.orderId &&
          item.paymentId &&
          item.signature &&
          now - item.savedAt < KEEP_MS,
      )
    : [];
}

// Changes run one at a time, so two cannot overwrite each other.
let queue = Promise.resolve();
function change(memberId, update) {
  const run = queue.then(async () => {
    const key = storageKey(memberId);
    const next = update(parsePendingTopUps(await AsyncStorage.getItem(key)));
    if (next.length) {
      await AsyncStorage.setItem(key, JSON.stringify(next));
    } else {
      await AsyncStorage.removeItem(key);
    }
  });
  queue = run.catch(() => {});
  return run;
}

export async function loadPendingTopUps(memberId) {
  await queue;
  try {
    return parsePendingTopUps(await AsyncStorage.getItem(storageKey(memberId)));
  } catch {
    return [];
  }
}

const remove = (memberId, paymentId) =>
  change(memberId, list => list.filter(item => item.paymentId !== paymentId));

// Saves a paid top-up, confirms it with the API and forgets it. Rejects
// when it could not be confirmed; it stays saved for the next try.
export async function confirmTopUp(memberId, payment) {
  // A phone that cannot save it must still confirm it now.
  await change(memberId, list => [
    ...list.filter(item => item.paymentId !== payment.paymentId),
    { ...payment, savedAt: Date.now() },
  ]).catch(() => {});
  const result = await verifyTopUp(payment);
  await remove(memberId, payment.paymentId).catch(() => {});
  return result;
}

// Tries every saved top-up again. Returns {confirmed, waiting}, two lists.
export async function retryPendingTopUps(memberId) {
  const confirmed = [];
  const waiting = [];
  for (const payment of await loadPendingTopUps(memberId)) {
    try {
      await verifyTopUp(payment);
      confirmed.push(payment);
      await remove(memberId, payment.paymentId).catch(() => {});
    } catch {
      waiting.push(payment);
    }
  }
  return { confirmed, waiting };
}
