import api from './client';

// Sends the member's rating of the app (Settings' Rate the App):
// rating 1–5 and a description (required, up to 255). Returns the API's
// message.
export async function rateApp(rating, description) {
  const response = await api.post('rate-us', { rating, description });
  return response.data.message;
}

// Messages staff have running now (admin panel → App Messages), newest
// first: [{id, title, message, image_url}]. Which were seen is kept on the
// phone (seenAppMessages.js).
export async function getAppMessages() {
  const response = await api.get('app-messages');
  const messages = response.data?.data?.messages;
  return Array.isArray(messages) ? messages : [];
}

// The newest Android build on Google Play and the oldest one still allowed
// (admin panel → App Version): {latest_build, minimum_build}, null when not
// set. Works signed out too.
export async function getAppVersion() {
  const response = await api.get('app-version');
  return response.data?.data ?? null;
}
