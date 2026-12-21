import api from '../src/api/client';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../src/api/optionsApi';
import {
  registerAccount,
  submitRegistrationPhoto,
  submitRegistrationStep,
} from '../src/api/registrationApi';

afterEach(() => jest.restoreAllMocks());

test('registerAccount posts step 1 and unwraps the data', async () => {
  const data = { member: { id: 5 }, registration_token: 't' };
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { data } });
  await expect(registerAccount({ full_name: 'A' })).resolves.toEqual(data);
  expect(post).toHaveBeenCalledWith('auth/register', { full_name: 'A' });
});

test('later steps send the registration token header', async () => {
  const post = jest
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { data: {} } });
  await submitRegistrationStep(3, 5, 'tok', { education: 'MBA' });
  expect(post).toHaveBeenCalledWith(
    'auth/register/step-3/5',
    { education: 'MBA' },
    { headers: { 'X-Registration-Token': 'tok' } },
  );
});

test('options endpoints pass their parent ids', async () => {
  const get = jest
    .spyOn(api, 'get')
    .mockResolvedValueOnce({ data: { data: { genders: ['Male'] } } })
    .mockResolvedValueOnce({
      data: { data: { states: [{ id: 1, name: 'HP' }] } },
    })
    .mockResolvedValueOnce({ data: { data: { cities: [] } } });
  await expect(getRegistrationOptions()).resolves.toEqual({
    genders: ['Male'],
  });
  await expect(getStates(1)).resolves.toEqual([{ id: 1, name: 'HP' }]);
  await expect(getCities(9)).resolves.toEqual([]);
  expect(get).toHaveBeenNthCalledWith(1, 'options/registration');
  expect(get).toHaveBeenNthCalledWith(2, 'options/states', {
    params: { country_id: 1 },
  });
  expect(get).toHaveBeenNthCalledWith(3, 'options/cities', {
    params: { state_id: 9 },
  });
});

test('the photo step uploads multipart form data with the token', async () => {
  const post = jest
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { data: {} } });
  const append = jest.spyOn(FormData.prototype, 'append');
  await submitRegistrationPhoto(5, 'tok', {
    uri: 'file:///p.jpg',
    type: 'image/jpeg',
    fileName: 'p.jpg',
  });
  expect(append).toHaveBeenCalledWith('photo', {
    uri: 'file:///p.jpg',
    type: 'image/jpeg',
    name: 'p.jpg',
  });
  const [path, body, config] = post.mock.calls[0];
  expect(path).toBe('auth/register/step-5/5');
  expect(body).toBeInstanceOf(FormData);
  expect(config.headers).toEqual({
    'X-Registration-Token': 'tok',
    'Content-Type': 'multipart/form-data',
  });
});

test('skipping the photo still completes step 5', async () => {
  const post = jest
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { data: {} } });
  const append = jest.spyOn(FormData.prototype, 'append');
  await submitRegistrationPhoto(5, 'tok', null);
  expect(append).not.toHaveBeenCalled();
  // Never an empty FormData: Android cannot send one.
  expect(post).toHaveBeenCalledWith(
    'auth/register/step-5/5',
    {},
    { headers: { 'X-Registration-Token': 'tok' } },
  );
});
