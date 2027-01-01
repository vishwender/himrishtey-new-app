import pageTitle from '../src/navigation/pageTitles';

test.each([
  ['Wallet', undefined, 'My Wallet'],
  ['About', undefined, 'About HimRishtey'],
  ['EditLifestyle', undefined, 'Lifestyle & About Me'],
  ['ActivityProfiles', { section: 'liked_you' }, 'Liked You'],
  ['ActivityProfiles', undefined, 'Profiles'],
  ['ActivityInterests', { direction: 'sent' }, 'Interests Sent'],
  ['ActivityInterests', { direction: 'received' }, 'Interests Received'],
  ['Information', { page: 'refund' }, 'Refund & Cancellation Policy'],
  ['Information', { page: 'nope' }, 'Information'],
  // Their headings are inside the page.
  ['Login', undefined, undefined],
])('%s %j is titled %s', (name, params, title) => {
  expect(pageTitle({ name, params })).toBe(title);
});
