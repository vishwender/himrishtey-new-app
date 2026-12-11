import { normalizeError } from '../src/api/client';

describe('normalizeError', () => {
  test('uses the server message and Laravel field errors', () => {
    const result = normalizeError({
      response: {
        status: 422,
        data: { message: 'Invalid data', errors: { login: ['Required'] } },
      },
    });
    expect(result).toMatchObject({
      status: 422,
      message: 'Invalid data',
      fieldErrors: { login: ['Required'] },
    });
  });

  test('reports network failures without a response', () => {
    expect(normalizeError({ code: 'ERR_NETWORK' }).message).toMatch(
      /Unable to reach the server/,
    );
  });

  test('reports timeouts', () => {
    expect(normalizeError({ code: 'ECONNABORTED' }).message).toMatch(
      /timed out/,
    );
  });
});
