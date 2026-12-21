import RazorpayCheckout from 'react-native-razorpay';

import { brand, colors } from '../theme';

// Razorpay's payment screen (react-native-razorpay). Its result is never
// trusted on its own: the API confirms every payment with Razorpay before a
// wallet is credited or a membership starts.

// Razorpay's Android codes (com.razorpay.Checkout): closed without paying,
// and no connection. iOS numbers these differently: check when adding iOS.
const CANCELLED_CODE = 0;
const NETWORK_CODE = 2;

// Opens the payment screen for an order made by the API. Resolves with
// {orderId, paymentId, signature}; rejects with {cancelled, message}.
export async function openCheckout({
  key,
  orderId,
  amountInPaise,
  description,
  member,
}) {
  let result;
  try {
    result = await RazorpayCheckout.open({
      key,
      order_id: orderId,
      amount: amountInPaise,
      currency: 'INR',
      name: brand.name,
      description,
      prefill: {
        name: member?.full_name || '',
        email: member?.email || '',
        contact: member?.mobile_number || '',
      },
      theme: { color: colors.primary },
    });
  } catch (error) {
    throw checkoutError(error);
  }
  if (!result?.razorpay_payment_id || !result?.razorpay_signature) {
    throw checkoutError(null);
  }
  return {
    orderId: result.razorpay_order_id || orderId,
    paymentId: result.razorpay_payment_id,
    signature: result.razorpay_signature,
  };
}

// Razorpay's error → {cancelled, message}. Its description may be plain
// text or JSON ({error: {description, reason}}).
export function checkoutError(error) {
  let detail = error?.error || null;
  if (!detail && typeof error?.description === 'string') {
    try {
      detail = JSON.parse(error.description)?.error || null;
    } catch {
      detail = null;
    }
  }
  const text =
    typeof detail?.description === 'string' &&
    detail.description !== 'undefined'
      ? detail.description
      : '';
  const code = error?.code == null ? null : Number(error.code);
  // Code 0 also covers a payment the bank refused, which states why.
  const cancelled =
    detail?.reason === 'payment_cancelled' ||
    (code === CANCELLED_CODE && !text);
  if (cancelled) {
    return { cancelled, message: 'Payment cancelled.' };
  }
  if (code === NETWORK_CODE) {
    return {
      cancelled,
      message: 'Could not reach Razorpay. Check your internet and try again.',
    };
  }
  return {
    cancelled,
    message: text || 'The payment did not go through. Please try again.',
  };
}

// A random UUID (v4) naming one purchase attempt, so the API can recognise
// a repeated request. Not a secret.
export function requestKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });
}
