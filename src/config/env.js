// Public client configuration only. Never put server secrets here.
//
// Backend: the Laravel API in ~/Documents/production/gallpakki.com
// (DDEV project "production"). It serves several brands; appCode selects
// the member database and is sent as the X-App-Code header.
//
// Local DDEV (project "production") over HTTPS. Over USB run
// `adb reverse tcp:8443 tcp:443` (`npm run phone` does it). Debug builds
// trust the DDEV CA for this hostname only; if it changes, update
// android/app/src/debug/res/xml/debug_network_security_config.xml too.
export const API_CONFIG = {
  baseURL: 'https://himrishtey-production.ddev.site:8443/api/v1/',
  timeout: 15000,
  appCode: 'himrishtey',
};
