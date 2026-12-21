import RazorpayCheckout from 'react-native-razorpay';

import { checkoutError, openCheckout } from '../src/services/payments';
import { parsePendingTopUps } from '../src/services/pendingTopUps';
import { parseTopUp } from '../src/screens/wallet/walletFeed';

test('checkout errors: cancelled, a stated reason, and anything else', () => {
  // What Android sends when the member closes Razorpay's screen.
  expect(checkoutError({ code: 0, description: 'undefined' }).cancelled).toBe(
    true,
  );
  expect(
    checkoutError({
      code: 0,
      description: '{"error":{"description":"undefined"}}',
    }).cancelled,
  ).toBe(true);
  expect(checkoutError({ code: 2, description: 'x' })).toEqual({
    cancelled: false,
    message: expect.stringMatching(/internet/),
  });
  expect(
    checkoutError({
      code: 0,
      description: '{"error":{"reason":"payment_cancelled"}}',
    }).cancelled,
  ).toBe(true);
  expect(
    checkoutError({
      code: 0,
      description: '{"error":{"description":"Card declined"}}',
    }),
  ).toEqual({ cancelled: false, message: 'Card declined' });
  expect(checkoutError(undefined).message).toMatch(/did not go through/);
});

test('a result without a signature is not a payment', async () => {
  RazorpayCheckout.open.mockResolvedValueOnce({ razorpay_payment_id: 'pay' });
  await expect(openCheckout({ orderId: 'o' })).rejects.toMatchObject({
    cancelled: false,
  });
});

test('top-up amounts', () => {
  expect(parseTopUp(' 250.50 ')).toEqual({ amount: 250.5 });
  expect(parseTopUp('1')).toEqual({ amount: 1 });
  expect(parseTopUp('100000')).toEqual({ amount: 100000 });
  ['', '0', '100001', '1.234', '1,000', '-5', 'abc'].forEach(text =>
    expect(parseTopUp(text).error).toBeTruthy(),
  );
});

test('saved top-ups: unreadable, incomplete and week-old ones are dropped', () => {
  const now = 10 * 24 * 60 * 60 * 1000;
  const item = { orderId: 'o', paymentId: 'p', signature: 's', savedAt: now };
  expect(parsePendingTopUps(null, now)).toEqual([]);
  expect(parsePendingTopUps('oops', now)).toEqual([]);
  expect(
    parsePendingTopUps(
      JSON.stringify([
        item,
        { ...item, savedAt: 0 },
        { ...item, signature: '' },
      ]),
      now,
    ),
  ).toEqual([item]);
});
