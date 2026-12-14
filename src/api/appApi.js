import api from './client';

// Sends the member's rating of the app (Settings' Rate the App):
// rating 1–5 and a description (required, up to 255). Returns the API's
// message.
export async function rateApp(rating, description) {
  const response = await api.post('rate-us', { rating, description });
  return response.data.message;
}
