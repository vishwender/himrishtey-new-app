// Public client configuration only. Never put server secrets here.
//
// Local DDEV over USB: run `adb reverse tcp:8443 tcp:443` first.
// The debug build trusts the DDEV CA for himshaadiapi.ddev.site only
// (android/app/src/debug/res/xml/debug_network_security_config.xml).
// If the new API uses a different local hostname, update that file too.
export const API_CONFIG = {
  baseURL: 'https://himshaadiapi.ddev.site:8443/api/v1/',
  timeout: 15000,
};
