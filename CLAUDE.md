# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

React Native CLI app (no Expo), plain JavaScript: `.js` for logic, `.jsx` for components. Android first. It succeeds `../HimrishteyApp` with a new design and a new API. Build the design from scratch: do not copy colours, assets or layouts from the old app. `src/theme/` holds neutral placeholder tokens until the new theme exists.

## Commands

```sh
npm start                          # Metro
npm run android                    # second terminal, emulator/device connected
npm run lint                       # eslint (@react-native config)
npm test -- --runInBand            # all Jest tests
npx jest __tests__/apiClient.test.js       # one file
npx jest -t 'reports timeouts'             # one test by name
```

Local API is DDEV at `https://himshaadiapi.ddev.site:8443/api/v1/` (`src/config/env.js`). Over USB run `adb reverse tcp:8443 tcp:443`. Debug builds trust the DDEV CA for that hostname only via `android/app/src/debug/res/xml/debug_network_security_config.xml`; if the API hostname changes, update both files.

Release builds need the `HIMSHAADI_UPLOAD_*` Gradle properties in `~/.gradle/gradle.properties` (never in the repo).

## Architecture

The auth/session flow spans three layers that must stay decoupled:

- **`src/api/client.js`**: the single axios instance. It holds the token in module state (`setAuthToken`) and attaches it as a bearer header. On a 401 it calls a handler registered with `setUnauthorizedHandler`. Every rejection goes through `normalizeError`, so callers always get `{message, status, fieldErrors, original}`, where `fieldErrors` is Laravel's `errors` object. Screens should show `error.message` and `error.fieldErrors`, not inspect axios errors.
- **`src/services/authStorage.js`**: persists the token in Keychain/Keystore via react-native-keychain. Never store tokens in AsyncStorage.
- **`src/context/AuthContext.jsx`**: owns the session. It restores the token on launch, registers the 401 handler as `signOut`, and exposes `useAuth()` → `{user, loading, signIn, signOut, refreshUser}`. A `sessionVersion` ref is bumped on every sign in and sign out so stale async results are dropped. Keep this pattern in any new async session work. If restoring fails on a network error, the stored token is kept so the next launch can retry.

API modules live in `src/api/<area>Api.js` and use the shared client. `authApi.js` still uses the old app's paths (`auth/login`, `member/profile`) as placeholders until the new API contract is defined.

Navigation (`src/navigation/AppNavigator.jsx`) shows `LoadingScreen` while the session restores, then a native stack gated on `user`: the signed-in stack holds `MainTabs` (Home, Search, Activities, Account), the signed-out stack holds `Login`. Add new detail screens to the matching branch. Theme tokens come from `src/theme` (`colors`, `spacing`, `radius`, `typography`); shared UI components are `Screen`, `AppButton` and `AppTextInput` in `src/components/`.

## Testing

`jest.setup.js` mocks react-native-keychain (in-memory store), safe-area-context and lucide-react-native (icons render as plain `View`s). If a new native or ESM dependency breaks Jest, add a mock there or add the package to `transformIgnorePatterns` in `jest.config.js`.

## Open decisions (from README)

- Application ID is `com.himrishtey.newapp`, so it installs alongside the old `com.himshaadi`. Change it to ship as an update to the existing Play listing.
- Razorpay and the image picker/cropper are not installed yet. Add them when those features are built.
