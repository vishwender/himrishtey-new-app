import api from '../src/api/client';

// jest.setup.js replaces axios's own way of sending a request.
test('a request no test has faked fails without reaching a server', async () => {
  await expect(api.get('app-version')).rejects.toMatchObject({
    status: null,
    original: {
      code: 'ERR_NETWORK',
      config: { adapter: expect.any(Function) },
    },
  });
});
