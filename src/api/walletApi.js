import api from './client';

// The signed-in member's wallet: {member_id, profile_id, balance, currency}
// (currency 'INR'; balance can be a number or a numeric string).
export async function getWallet() {
  const response = await api.get('wallet');
  return response.data.data;
}

// {member_id, profile_id, current_balance, currency, transactions}, newest
// first. Each transaction is {id, type: 'credit' | 'debit', amount, balance
// (after it), added_by, date ('YYYY-MM-DD HH:mm:ss' or null)}. One wallet
// record can give both a credit and a debit with the same id.
export async function getWalletTransactions() {
  const response = await api.get('wallet/transactions');
  return response.data.data;
}

// Recharge offers set up by the admin, cheapest first: [{id, title,
// description, amount, add_on_percentage, final_amount}] (numbers may come
// as strings, or be missing).
export async function getWalletOffers() {
  const response = await api.get('offers');
  const offers = response.data.data?.offers;
  return Array.isArray(offers) ? offers : [];
}
