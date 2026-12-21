// Public client configuration only. Never put server secrets here.
//
// Backend: the Laravel API in ~/Documents/production/gallpakki.com
// (DDEV project "production"). It serves several brands; appCode selects
// the member database and is sent as the X-App-Code header.
//
// live: himrishtey.com, with real members. Interests and OTPs send real SMS,
// saves change real profiles, and payments may take real money.
//
// local: DDEV (project "production") over HTTPS. Over USB run
// `adb reverse tcp:8443 tcp:443` (`npm run phone` does it). Debug builds
// trust the DDEV CA for this hostname only; if it changes, update
// android/app/src/debug/res/xml/debug_network_security_config.xml too.
const SERVERS = {
  live: 'https://himrishtey.com/api/v1/',
  local: 'https://himrishtey-production.ddev.site:8443/api/v1/',
};

// The server every build uses: 'live' or 'local'. Changing it signs members
// out, as a login is only valid on the server that gave it.
const SERVER = 'local';

export const API_CONFIG = {
  baseURL: SERVERS[SERVER],
  timeout: 15000,
  appCode: 'himrishtey',
};
