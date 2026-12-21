import api from './client';

// Membership types set up by the admin: [{id, name, plan_guide,
// plan_description, terms_and_conditions}].
export async function getMemberships() {
  const response = await api.get('memberships');
  const list = response.data.data;
  return Array.isArray(list) ? list : [];
}

// One type's plans, shortest first: {membership, plans: [{id, plan_name,
// duration_days, view_contact, view_profile, plan_cost,
// discount_percentage, final_cost}]} (final_cost may be a string).
export async function getMembershipPlans(membershipTypeId) {
  const response = await api.get(
    `memberships/${encodeURIComponent(membershipTypeId)}/plans`,
  );
  const data = response.data.data;
  return {
    membership: data?.membership ?? null,
    plans: Array.isArray(data?.plans) ? data.plans : [],
  };
}

// The member's last 5 paid membership purchases, newest first: [{id,
// plan_name, amount_in_paise, duration_days, wallet_reward, activated_on
// ('YYYY-MM-DD'), ...}]. From memberships/purchases, which also lists
// pending ones (getPendingPurchases).
export async function getRecentPurchases() {
  const response = await api.get('memberships/purchases');
  const list = response.data.data?.recent_purchases;
  if (!Array.isArray(list)) {
    throw new Error('Unable to load recent purchases.');
  }
  return list;
}

// Purchases started but not confirmed as paid, newest first, in the same
// form with `status: 'pending'`. Some were simply never paid.
export async function getPendingPurchases() {
  const response = await api.get('memberships/purchases');
  const list = response.data.data?.purchases;
  return Array.isArray(list) ? list : [];
}

// Starts buying a plan at the price shown: {id, order_id, amount_in_paise,
// razorpay_key, status, ...}. 409 when the price has changed. An unpaid
// purchase of the same plan is returned again instead of a new one.
export async function createPurchase(planId, amountInPaise, key) {
  const response = await api.post('memberships/purchases', {
    plan_id: planId,
    expected_amount_in_paise: amountInPaise,
    request_key: key,
  });
  return response.data.data;
}

// Asks the API to check a purchase with Razorpay and start the membership
// if it is paid (once). Returns the purchase: `status` 'paid' or 'pending'.
export async function verifyPurchase(purchaseId) {
  const response = await api.post(
    `memberships/purchases/${encodeURIComponent(purchaseId)}/verify`,
  );
  return response.data.data;
}

// Asks the team to call the member about membership plans (texts support
// the member's profile ID and name). Returns {message, cooldownSeconds}
// (the API's confirmation text is worth showing). After a request the API
// refuses more for 10 minutes: 429 with `retry_after` (seconds) in the
// response body; 503 when the SMS service fails.
export async function requestCallback() {
  const response = await api.post('memberships/callback-request');
  return {
    message: response.data.message,
    cooldownSeconds: response.data.data?.cooldown_seconds ?? null,
  };
}
