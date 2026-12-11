# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

React Native CLI app (no Expo), plain JavaScript: `.js` for logic, `.jsx` for components. Android first. It succeeds `../HimrishteyApp` with a new design and a new API. Do not copy colours, assets or layouts from the old app; the visual style follows the himrishtey.com website (crimson/indigo/gold, Inter, website logo).

## Commands

```sh
npm start                          # Metro
npm run phone                      # after a reboot: adb reverse 8443->443 and 8081, then Metro (needs exactly one device, or ANDROID_SERIAL)
npm run android                    # second terminal, emulator/device connected
npx react-native run-android --active-arch-only   # same, but builds only the connected device's CPU type (much faster)
npm run lint                       # eslint (@react-native config)
npm test -- --runInBand            # all Jest tests
npx jest __tests__/apiClient.test.js       # one file
npx jest -t 'reports timeouts'             # one test by name
```

If a native build fails with a missing `android_gradle_build_mini.json` under `node_modules/<package>/android/.cxx/`, that package's CMake cache is stale: delete that `.cxx` folder and rebuild.

Backend is the Laravel API in `~/Documents/production/gallpakki.com` (DDEV project `production`; its routes are in `routes/api.php`, controllers in `app/Http/Controllers/Api/V1`; run its tests with `ddev exec php artisan test --compact`. Note `/tests/` is gitignored there). It serves four brands from one codebase; every request must send `X-App-Code` (this app: `himrishtey`, set as `API_CONFIG.appCode`), or the API returns 400. Responses are `{success, message, data}`.

Local API is DDEV at `https://production.ddev.site:8443/api/v1/` (`src/config/env.js`). Over USB run `adb reverse tcp:8443 tcp:443`. Debug builds trust the DDEV CA for that hostname only via `android/app/src/debug/res/xml/debug_network_security_config.xml`; if the API hostname changes, update both files.

Release builds need the `HIMSHAADI_UPLOAD_*` Gradle properties in `~/.gradle/gradle.properties` (never in the repo).

## Architecture

The auth/session flow spans three layers that must stay decoupled:

- **`src/api/client.js`**: the single axios instance. It holds the token in module state (`setAuthToken`) and attaches it as a bearer header. On a 401 it calls a handler registered with `setUnauthorizedHandler`. Every rejection goes through `normalizeError`, so callers always get `{message, status, code, fieldErrors, original}` (`code` is the API's machine code, e.g. `ADULT_ACCESS_REQUIRED`), where `fieldErrors` is Laravel's `errors` object. Screens should show `error.message` and `error.fieldErrors`, not inspect axios errors.
- **`src/services/authStorage.js`**: persists the token in Keychain/Keystore via react-native-keychain. Never store tokens in AsyncStorage.
- **`src/context/AuthContext.jsx`**: owns the session. It restores the token on launch, registers the 401 handler as `signOut`, and exposes `useAuth()` → `{user, loading, signIn, signOut, refreshUser}`. A `sessionVersion` ref is bumped on every sign in and sign out so stale async results are dropped. Keep this pattern in any new async session work. If restoring fails on a network error, the stored token is kept so the next launch can retry.

API modules live in `src/api/<area>Api.js` and use the shared client. API functions return the unwrapped `response.data.data` (or the relevant part of it), not the envelope. Login (`auth/login`) accepts an email, mobile number or profile ID as `login`, and can return 409 (several accounts match: use profile ID) or 403 `ADULT_ACCESS_REQUIRED`. `LoginScreen` also offers login by OTP (Password | OTP switch): `auth/login/otp/request` takes the same `login` value and texts a 4-digit OTP to the member's registered mobile, then `auth/login/otp/verify` (`challenge_id`, `otp`; 5 min, 5 attempts) returns the same token payload as password login.

Dropdown values come from the backend, never hard-coded lists: `src/api/optionsApi.js` calls `options/registration` (all short lists) and `options/states?country_id=` / `options/cities?state_id=`. These read each brand's admin-managed tables. Values are the exact strings stored on members (some legacy education/occupation values have stray spaces): send them back unchanged; `AppSelect` only trims the displayed label. Locations are stored as names, not IDs.

Sign-up (`src/screens/auth/signup/`) covers all 5 API steps. Step 5 (`PhotoStep`) is an optional profile photo picked with `react-native-image-picker` (gallery or camera, resized to ≤1600 px at 0.85 quality; JPG/PNG/WebP up to 5 MB) and uploaded as multipart `photo`; skipping still calls step 5 with no file to complete registration. Step 1 (`auth/register`) creates the member and returns `registration_token` (2 h); `src/api/registrationApi.js` sends it as `X-Registration-Token` on steps 2–5. Registration does not log in. Step 1 cannot be resubmitted once the account exists. Form state, payloads and client checks live in `signupForm.js` (pure, unit-tested). The backend only rejects a *missing* token when `REGISTRATION_TOKEN_REQUIRED=true` (default false, so the old app keeps working); a wrong or expired token is always rejected. Birth date is sent as `YYYY-MM-DD`, birth time as `hh:mm AM`.

Forgot password (`ForgotPasswordScreen`) is OTP by SMS: request (mobile) → verify (4-digit OTP, 5 min, 5 attempts) → reset (signs the member out everywhere).

Navigation (`src/navigation/AppNavigator.jsx`) shows `LoadingScreen` while the session restores (inside `LoadingOverlay`, which fades out over the app once it is ready: the whole screen when going to the tabs, only the spinner when going to Welcome, after Welcome's logo reports in via `useIntroAnimation`), then a native stack gated on `user`: the signed-in stack holds `MainTabs` (Discover, Search, Activities, Account), the signed-out stack starts at `Welcome` (logo, website headline, Log in and Register buttons) and holds `Login`, `ForgotPassword` and `SignUp`. A saved session skips Welcome and opens the tabs. To return to the Login screen already in the stack use `navigation.popTo('Login')`: in React Navigation 7, `navigate` to a screen that is not on top pushes a second copy. Screens slide in from the right (`animation: 'ios_from_right'` on the stack); `Main` and `Welcome` use `fade`, which only applies when logging in or out swaps the stack. Login, ForgotPassword and SignUp use `plainHeader`, a custom header (`BandHeader`: a bar below the status bar with a back arrow that calls `goBack`, shown only when there is a screen to go back to; no border band at the top, only the `footer` one); the stack measures it, so `HeaderHeightContext` stays correct. Add new detail screens to the matching branch. Shared UI components are `Screen` (with `scroll`, it wraps the form in a `KeyboardAvoidingView` with `behavior="padding"` and the navigation header height as offset: the app is edge-to-edge, so Android ignores `adjustResize` and does not resize for the keyboard); optional `header`/`footer` are drawn full width above and below the content, do not scroll, and the footer hides while the keyboard is open. Login, ForgotPassword and SignUp pass `<BorderBand />` as `footer`; `AppButton` (optional `icon`: a lucide icon component shown before the title), `AppTextInput` (optional `icon` shown inside the field on the left, crimson while focused; password fields get a show/hide eye button), `AppSelect` (dropdown that opens as a bottom sheet over a dimmed screen, up to 70% of the screen tall, with search above 10 options; accepts strings or `{value, label}`) `BrandLogo` (the logo, sized from the screen) and `BorderBand` (the embroidered band `brand.borderBand`, full width; the only band on each signed-out screen is at the bottom: on Welcome it is faded in with its content) in `src/components/`. `LoadingScreen` centres the logo; `WelcomeScreen` starts its logo from that centre and glides it up while its content slides in (`src/hooks/useIntroAnimation.js`: built-in `Animated`, native driver, skipped when the phone's Remove animations setting is on), so both must keep using `BrandLogo` at the same size.

## Theme

`src/theme/brand.js` is the only file holding raw colours, font names and the logo, so retheming is a one-file edit. The exception is the native splash (Android window background, shown until JS draws `LoadingScreen`): `android/app/src/main/res/values/colors.xml` (`splash_background` = `brand.page`) and `res/drawable-nodpi/splash_logo.png` (a copy of the logo) must be updated by hand when retheming; its size steps in `res/values*/dimens.xml` match `BrandLogo`'s 70%-of-width sizing. The app icon is the himrishtey.com favicon emblem (`src/assets/images/app-icon-source.png`) on `ic_launcher_background` (also `brand.page`): an adaptive icon in `res/mipmap-anydpi-v26/` with `ic_launcher_foreground.png` per density, plus legacy `ic_launcher`/`ic_launcher_round` PNGs. To change it, replace the source image, run `python3 scripts/make-app-icons.py` (needs Pillow; keep its `BACKGROUND` equal to `ic_launcher_background`), then rebuild. `colors.js` derives semantic tokens from it (e.g. `primaryPressed`, `primarySoft` via `colorUtils.mix`), and `typography.js` maps text styles to font files. Components use only tokens (`colors.*`, `typography.*`, `spacing.*`, `radius.*`; `colors.scrim` dims the screen behind sheets), never hex values. React Native 0.87 has no `StyleSheet.absoluteFillObject` (spreading it silently adds nothing): use `StyleSheet.absoluteFill`. Fonts are static TTFs in `android/app/src/main/assets/fonts/` (Android only; iOS not linked yet): Inter for everything, plus Playfair Display SemiBold Italic (`brand.fonts.display`, `typography.display`) for the Welcome headline. Both are SIL OFL (licences beside them). Google Fonts only publishes Playfair Display as a variable font, which Android cannot set a weight on: the static file is Google's own instance, served as TTF by `fonts.googleapis.com/css2` to a non-browser user agent. Select weight with `fontFamily` (`Inter-SemiBold`), never `fontWeight`: Android does not synthesise weights for bundled fonts. Adding a font file needs a native rebuild.

## Testing

`jest.setup.js` mocks react-native-keychain (in-memory store), safe-area-context, lucide-react-native (icons render as plain `View`s) and react-native-image-picker (resolves `{didCancel: true}`; set `mockResolvedValueOnce` per test). Jest has no native animation driver, so `useNativeDriver: true` animations may never finish there: tests that depend on one spy on `Animated.timing` to run it in JS or finish it at once (see `AppSelect`, `SignUpScreen`, `WelcomeScreen` tests). If a new native or ESM dependency breaks Jest, add a mock there or add the package to `transformIgnorePatterns` in `jest.config.js`.

## Open decisions (from README)

- Application ID is `com.himrishtey.newapp`, so it installs alongside the old `com.himshaadi`. Change it to ship as an update to the existing Play listing.
- Razorpay is not installed yet. Add it when payments are built. The image picker has no cropping; switch to `react-native-image-crop-picker` if square crops are needed.
