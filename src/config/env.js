// Public client configuration only. Never put server secrets here.
//
// Backend: the Laravel API in ~/Documents/production/gallpakki.com
// (DDEV project "production"). It serves several brands; appCode selects
// the member database and is sent as the X-App-Code header.
//
// Local DDEV over USB: run `adb reverse tcp:8080 tcp:80` first.
// This Mac's DDEV (project "himrishtey-production") serves HTTPS with an
// untrusted default certificate (no mkcert CA), so the app uses plain HTTP,
// which only debug builds allow. For HTTPS (`adb reverse tcp:8443 tcp:443`),
// the hostname and CA must match
// android/app/src/debug/res/xml/debug_network_security_config.xml.
export const API_CONFIG = {
  baseURL: 'http://himrishtey-production.ddev.site:8080/api/v1/',
  timeout: 15000,
  appCode: 'himrishtey',
};
