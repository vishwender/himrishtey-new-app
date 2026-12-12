import api from '../src/api/client';
import {
  PROFILE_SECTION_PATHS,
  saveProfileSection,
  updateBasicProfile,
  updatePartnerPreferencesProfile,
} from '../src/api/profileApi';

afterEach(() => jest.restoreAllMocks());

test('updateBasicProfile puts the fields and returns message and member', async () => {
  const put = jest.spyOn(api, 'put').mockResolvedValue({
    data: {
      success: true,
      message: 'Basic profile updated successfully.',
      data: { member: { id: 1, full_name: 'New' } },
    },
  });
  const result = await updateBasicProfile({ full_name: 'New' });
  expect(put).toHaveBeenCalledWith('profile/basic', { full_name: 'New' });
  expect(result).toEqual({
    message: 'Basic profile updated successfully.',
    member: { id: 1, full_name: 'New' },
  });
});

test('every section has its endpoint', async () => {
  const put = jest.spyOn(api, 'put').mockResolvedValue({ data: { data: {} } });
  await updatePartnerPreferencesProfile({ looking_for: 'Bride' });
  expect(put).toHaveBeenCalledWith('profile/partner-preferences', {
    looking_for: 'Bride',
  });
  expect(Object.keys(PROFILE_SECTION_PATHS)).toHaveLength(8);
});

test('a missing message or member falls back', async () => {
  jest.spyOn(api, 'put').mockResolvedValue({ data: {} });
  expect(await saveProfileSection('family', {})).toEqual({
    message: 'Your profile has been updated.',
    member: null,
  });
});

test('an unknown section throws without calling the API', async () => {
  const put = jest.spyOn(api, 'put');
  await expect(saveProfileSection('nope', {})).rejects.toThrow(
    'Unknown profile section',
  );
  expect(put).not.toHaveBeenCalled();
});
