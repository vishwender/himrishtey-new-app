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

test('normalizeError keeps the API error code', () => {
  const result = normalizeError({
    response: {
      status: 403,
      data: { code: 'ADULT_ACCESS_REQUIRED', message: 'Adults only' },
    },
  });
  expect(result).toMatchObject({ status: 403, code: 'ADULT_ACCESS_REQUIRED' });
});

test('normalizeError reads an error that names its one field', () => {
  const message = 'An account with this email already exists.';
  const result = normalizeError({
    response: { status: 422, data: { message, field: 'email' } },
  });
  expect(result.message).toBe(message);
  expect(result.fieldErrors).toEqual({ email: [message] });
});
