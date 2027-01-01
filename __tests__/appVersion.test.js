import {
  isPutOff,
  LATER_FOR,
  putOff,
  updateStatus,
} from '../src/services/appVersion';

const version = (latest_build, minimum_build = null) => ({
  latest_build,
  minimum_build,
});

test('asks by build number, compared as numbers', () => {
  expect(updateStatus(version(35), '34')).toBe('available');
  expect(updateStatus(version(100), '99')).toBe('available');
  expect(updateStatus(version(35), '35')).toBeNull();
  expect(updateStatus(version(35), '36')).toBeNull();
  expect(updateStatus(version(36, 35), '34')).toBe('required');
  expect(updateStatus(version(36, 34), '34')).toBe('available');
});

test('never locks out on missing, unreadable or impossible values', () => {
  expect(updateStatus(null, '34')).toBeNull();
  expect(updateStatus(version(null, 40), '34')).toBeNull();
  expect(updateStatus(version('soon', 40), '34')).toBeNull();
  expect(updateStatus(version(40, 40), 'unknown')).toBeNull();
  // Nobody could install the minimum.
  expect(updateStatus(version(35, 40), '34')).toBe('available');
});

test('Later hides that build for three days, and a newer one not at all', async () => {
  expect(await isPutOff(35, 1000)).toBe(false);
  await putOff(35, 1000);
  expect(await isPutOff(35, 1000 + LATER_FOR - 1)).toBe(true);
  expect(await isPutOff(35, 1000 + LATER_FOR)).toBe(false);
  expect(await isPutOff(36, 1001)).toBe(false);
  // The phone's clock was set back.
  expect(await isPutOff(35, 500)).toBe(false);
});
