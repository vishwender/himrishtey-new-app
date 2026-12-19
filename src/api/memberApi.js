import api from './client';

// Another member's profile, opened by profile ID (e.g. "HR1234"). The API
// only returns basic fields (name, birth date, height, religion, caste,
// education, occupation, location, photo, ...).
export async function getMemberProfile(profileId) {
  const response = await api.get(
    `search/profile/${encodeURIComponent(profileId)}`,
  );
  return response.data.data.member;
}

// The functions below take the numeric members.id, not the profile ID.

// {sent: boolean, interest: {id, status} | null}; status '0' pending,
// '1' accepted, '2' rejected.
export async function getInterestStatus(memberId) {
  const response = await api.get(`interests/${encodeURIComponent(memberId)}`);
  const data = response.data.data;
  return { sent: data?.sent === true, interest: data?.interest || null };
}

// Cancels a pending interest by its interest id. Returns true when done.
export async function cancelInterest(interestId) {
  const response = await api.delete(
    `interests/${encodeURIComponent(interestId)}/cancel`,
  );
  return response.data.data?.cancelled === true;
}

export async function getShortlistStatus(memberId) {
  const response = await api.get(`shortlisted/${encodeURIComponent(memberId)}`);
  return response.data.data?.shortlisted === true;
}

// Returns false (no longer shortlisted). Safe to repeat.
export async function removeShortlist(memberId) {
  const response = await api.delete(
    `shortlisted/${encodeURIComponent(memberId)}`,
  );
  return response.data.data?.shortlisted === true;
}

export async function getLikeStatus(memberId) {
  const response = await api.get(
    `profile-likes/${encodeURIComponent(memberId)}`,
  );
  return response.data.data?.liked === true;
}

// Likes or unlikes; returns the new state. Safe to repeat.
export async function setLiked(memberId, liked) {
  const url = `profile-likes/${encodeURIComponent(memberId)}`;
  const response = liked ? await api.post(url) : await api.delete(url);
  return response.data.data?.liked === true;
}

// Price to unlock a member's contact details:
// {price, wallet_balance, already_unlocked, can_afford, profile}.
export async function getContactQuote(memberId) {
  const response = await api.get(
    `profiles/${encodeURIComponent(memberId)}/contact/quote`,
  );
  return response.data.data;
}

// Unlocks contact details, charging wallet coins once (reopening is free).
// maximumPrice is the quoted price: the API refuses with 409 if it rose.
// Returns {contact_details, already_unlocked, coins_deducted, wallet_balance}.
// Fails with 402 (not enough coins; error.original.response.data.data has
// required_coins and wallet_balance) or 403 (no active membership).
export async function unlockContact(memberId, maximumPrice) {
  const response = await api.post(
    `profiles/${encodeURIComponent(memberId)}/contact/unlock`,
    { maximum_price: maximumPrice },
  );
  return response.data.data;
}

// Reports another member's profile (numeric members.id) with a reason from
// REPORT_REASONS and the details. The server knows who is reporting; it
// saves the report for staff. Returns the API's message.
export async function reportProfile({ memberId, reason, details }) {
  const response = await api.post(
    `profiles/${encodeURIComponent(memberId)}/report`,
    { reason, details: details.trim() },
  );
  return response.data.message;
}
