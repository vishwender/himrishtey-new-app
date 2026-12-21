import api from './client';

// Profiles for one Discover category. Returns {profiles, nextCursor}; pass
// nextCursor back to load the next page (null when there are no more).
//
// Most categories use discover/profiles (cursor paging). Near Me uses
// search/nearby, which pages by number: its "cursor" is the next page
// number as a string. `wider` adds the nearest towns after the member's own
// city, then the rest of the state (a server without it lists the city only).
// Nearby members carry no shortlist/interest state.
export async function getDiscoverProfiles({
  section,
  perPage = 10,
  cursor = null,
}) {
  if (section === 'nearby') {
    const page = cursor ? Number(cursor) : 1;
    const response = await api.get('search/nearby', {
      params: { per_page: perPage, page, wider: 1 },
    });
    const data = response.data.data;
    const current = Number(data?.pagination?.current_page) || page;
    const last = Number(data?.pagination?.last_page) || current;
    return {
      profiles: Array.isArray(data?.members) ? data.members : [],
      nextCursor: current < last ? String(current + 1) : null,
    };
  }

  const params = { section, per_page: perPage };
  if (cursor) {
    params.cursor = cursor;
  }
  const response = await api.get('discover/profiles', { params });
  const data = response.data.data;
  return {
    profiles: Array.isArray(data?.profiles) ? data.profiles : [],
    nextCursor: data?.next_cursor || null,
  };
}

// Sends an interest to a member (numeric members.id). Safe to repeat: if one
// already exists the API returns it. Returns {id, status, sent, ...}.
export async function sendInterest(memberId) {
  const response = await api.post(`interests/${encodeURIComponent(memberId)}`);
  return response.data.data;
}

// Adds a member (numeric members.id) to the shortlist. Safe to repeat.
export async function addShortlist(memberId) {
  const response = await api.post(
    `shortlisted/${encodeURIComponent(memberId)}`,
  );
  return response.data.data;
}
