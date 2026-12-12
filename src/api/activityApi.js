import api from './client';

// Counts for the Activities overview:
// {profile_views, liked_profiles, liked_you, likes_received,
//  interests_received, contacts_viewed, contact_views}.
export async function getActivityStats() {
  const response = await api.get('dashboard/stats');
  return response.data.data;
}

// Number of shortlisted profiles (the list endpoint returns all of them).
export async function getShortlistCount() {
  const response = await api.get('shortlisted');
  return response.data.data?.count;
}

// The interest lists come 1–100 at a time with an encrypted next_cursor.
// Every page is read (100 each, at most MAX_PAGES), so counts and status
// filters see the whole list.
const PER_PAGE = 100;
const MAX_PAGES = 20;

async function allInterests(path) {
  const items = [];
  let cursor = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = { per_page: PER_PAGE };
    if (cursor) {
      params.cursor = cursor;
    }
    const response = await api.get(path, { params });
    const data = response.data.data || {};
    items.push(...(Array.isArray(data.interests) ? data.interests : []));
    cursor = data.next_cursor || null;
    if (!cursor) {
      break;
    }
  }
  return items;
}

// Each item: {id, profile_id, status ('0' pending, '1' accepted,
// '2' rejected), sent_at, member: {id, profile_id, full_name, photo,
// city_living_in, state_living_in, ...}} — member is the recipient.
export function getSentInterests() {
  return allInterests('interests/sent');
}

// Same shape with received_at; member is the sender.
export function getReceivedInterests() {
  return allInterests('interests/received');
}

// Accept or reject a received interest by its interest id. Returns
// {id, status, status_label, ...}. Safe to repeat.
export async function acceptInterest(interestId) {
  const response = await api.put(
    `interests/${encodeURIComponent(interestId)}/accept`,
  );
  return response.data.data;
}

export async function rejectInterest(interestId) {
  const response = await api.put(
    `interests/${encodeURIComponent(interestId)}/reject`,
  );
  return response.data.data;
}
