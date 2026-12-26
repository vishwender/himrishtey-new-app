# HimRishtey — new app

React Native CLI app (no Expo), JavaScript (`.js` logic / `.jsx` components), Android first.
It is the successor to `../HimrishteyApp`, with a new design and a new API.

## Stack

| Area | Choice |
| --- | --- |
| Runtime | React Native 0.87.1, React 19.2.3, Hermes, New Architecture |
| Navigation | React Navigation 7 (native stack + bottom tabs), react-native-screens |
| HTTP | axios (`src/api/client.js`): bearer token, 401 sign-out, normalized errors |
| Session storage | react-native-keychain (Keystore/Keychain). Never AsyncStorage for tokens |
| Icons | lucide-react-native + react-native-svg |

## Structure

```text
App.jsx                    providers + navigator
src/
  config/env.js            API base URL and timeout (public values only)
  api/                     client.js plus one module per backend area (authApi.js, ...)
  services/                domain logic (authStorage.js)
  context/AuthContext.jsx  session state: user, loading, signIn, signOut, refreshUser
  navigation/              AppNavigator (auth gate) and MainTabs
  theme/                   colors, spacing/radius, typography (placeholder tokens)
  components/              shared UI (Screen, AppButton, AppTextInput)
  screens/                 auth, home, search, activities, account
__tests__/                 Jest tests
```

## Run

```sh
npm install
npm start                 # Metro
npm run android           # in a second terminal, with an emulator or device connected
npm run lint
npm test -- --runInBand
```

`android/local.properties` (gitignored) points Gradle at `~/Android/Sdk`.

### API server

`SERVER` in `src/config/env.js` picks the API for every build: `'live'` (`https://himrishtey.com/api/v1/`)
or `'local'` (DDEV, set now). Live has real members: interests and OTPs send real SMS, saves change real profiles, and payments
may take real money. After switching, restart the app and log in again.

### Local API (DDEV)

With `SERVER = 'local'` the app uses the address in `src/config/env.local.js`. That file is gitignored, so each
computer keeps its own: copy `src/config/env.local.example.js` to it, set the address and restart Metro. Without it
the app uses `https://himrishtey-production.ddev.site:8443/api/v1/`. Over USB run `adb reverse tcp:8443 tcp:443`.
Debug builds trust the DDEV CA only for the hostnames in
`android/app/src/debug/res/xml/debug_network_security_config.xml` (`himrishtey-production.ddev.site` and
`production.ddev.site`); add any other there and rebuild. Release builds are unaffected.

## Release signing

Release tasks fail unless these Gradle properties are set (put them in `~/.gradle/gradle.properties`, never in the repo):
`HIMSHAADI_UPLOAD_STORE_FILE`, `HIMSHAADI_UPLOAD_STORE_PASSWORD`, `HIMSHAADI_UPLOAD_KEY_ALIAS`, `HIMSHAADI_UPLOAD_KEY_PASSWORD`.

## Open decisions

- **Application ID** is `com.app.himrishtey`: this app ships as an update to the Play listing of the live Flutter app.
  It must be signed with that listing's upload key, and its `versionCode` must be higher than the Flutter app's.
- **API**: the Laravel API, a separate project (`/api/v1`), with `X-App-Code: himrishtey`.
- **Design**: follows the himrishtey.com website (crimson, indigo and gold; Inter). Colours, fonts and the logo are set in `src/theme/brand.js`; the launcher icon is the website's emblem, made by `scripts/make-app-icons.py`.
# himrishtey-new-app
