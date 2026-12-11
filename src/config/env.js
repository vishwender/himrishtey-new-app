// Public client configuration only. Never put server secrets here.
//
// Backend: the Laravel API in ~/Documents/production/gallpakki.com
// (DDEV project "production"). It serves several brands; appCode selects
// the member database and is sent as the X-App-Code header.
//
// Local DDEV over USB: run `adb reverse tcp:8443 tcp:443` first.
// The debug build trusts the DDEV CA for production.ddev.site only
// (android/app/src/debug/res/xml/debug_network_security_config.xml).
// If the local hostname changes, update that file too.
export const API_CONFIG = {
  baseURL: 'https://production.ddev.site:8443/api/v1/',
  timeout: 15000,
  appCode: 'himrishtey',
};
