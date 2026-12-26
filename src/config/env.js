// Public client configuration only. Never put server secrets here.
//
// Backend: the Laravel API (its own project, run locally with DDEV). It
// serves several brands; appCode selects the member database and is sent as
// the X-App-Code header.
//
// live: himrishtey.com, with real members. Interests and OTPs send real SMS,
// saves change real profiles, and payments may take real money.
//
// local: DDEV over HTTPS. Over USB run `adb reverse tcp:8443 tcp:443`
// (`npm run phone` does it). Each computer may have its own address: put it
// in env.local.js (gitignored; copy env.local.example.js), not here, so one
// computer's address never reaches the other through git. Without that file
// the address below is used. Debug builds trust the DDEV CA only for the
// hostnames in
// android/app/src/debug/res/xml/debug_network_security_config.xml.
let localServer = 'https://himrishtey-production.ddev.site:8443/api/v1/';
try {
  // Metro leaves a missing file inside try/catch to fail here, when run.
  localServer = require('./env.local').LOCAL_SERVER || localServer;
} catch {
  // No env.local.js on this computer.
}

const SERVERS = {
  live: 'https://himrishtey.com/api/v1/',
  local: localServer,
};

// The server every build uses: 'live' or 'local'. Changing it signs members
// out, as a login is only valid on the server that gave it.
const SERVER = 'local';

export const API_CONFIG = {
  baseURL: SERVERS[SERVER],
  timeout: 15000,
  appCode: 'himrishtey',
};
