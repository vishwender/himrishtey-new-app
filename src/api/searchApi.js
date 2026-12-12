import api from './client';

// Searches return 20 members a page (opposite gender, visible profiles only).
// params: the filters to send (see searchParams in searchForm.js).
// Returns {members, page, lastPage, total}.
async function search(endpoint, params, page) {
  const response = await api.get(endpoint, { params: { ...params, page } });
  const data = response.data.data || {};
  const pagination = data.pagination || {};
  const current = Number(pagination.current_page) || page;
  return {
    members: Array.isArray(data.members) ? data.members : [],
    page: current,
    lastPage: Number(pagination.last_page) || current,
    total: Number(pagination.total) || 0,
  };
}

// age_from, age_to, religion, cast, marital_status. Needs at least one
// (422 otherwise).
export function quickSearch(params, page = 1) {
  return search('search/quick', params, page);
}

// Any of the advanced filters, including none. Exact matches except
// education and occupation, which match part of the value.
export function advancedSearch(params, page = 1) {
  return search('search/advanced', params, page);
}
