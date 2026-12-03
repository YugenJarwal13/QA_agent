# QA Agent Mobile

React Native (Expo SDK 58) client for the QA Agent engine. It drives the existing
Flask server in `qa_agent/web/server.py`: test runs, live monitoring, findings,
reports and AI analysis all execute on the server. The app adds no backend code and
uses the server's API exactly as it is.

## Run it

1. Start the QA Agent server so phones on your network can reach it:

   ```bash
   qa-agent-web --host 0.0.0.0 --port 5000
   ```

2. Install and start the app:

   ```bash
   cd mobile
   npm install
   npx expo start
   ```

3. The app uses native modules that are not in Expo Go (Reanimated 4, SecureStore
   config, build properties), so run a development build:

   ```bash
   npx expo run:android   # or: npx expo run:ios (macOS)
   ```

   or build in the cloud with `npx eas-cli@latest build --profile development`.

4. On first launch, enter the server address, for example `http://192.168.1.20:5000`.
   The app checks it by calling `GET /api/server-config`.

Checks:

```bash
npm test                 # Jest unit tests (SSE parser, live-event reducer, request builder, utils)
npm run typecheck        # tsc --noEmit
npx expo-doctor
npx expo export --platform android --platform ios
```

### Build an installable Android APK (local, no Expo account)

Needs JDK 17+ and the Android SDK (`ANDROID_HOME`). `android/` is generated and git-ignored.

```bash
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
# -> android/app/build/outputs/apk/release/app-release.apk
```

**Windows notes.** The native (C++) steps exceed the 260-character path limit. Enable
long paths once (admin PowerShell:
`New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`)
and use ninja 1.12 or newer in the SDK's CMake `bin` folder (CMake 3.22.1 ships 1.10.2,
which is not long-path aware). On machines with 8 GB of RAM, add
`--max-workers=2 -Pkotlin.compiler.execution.strategy=in-process` and keep emulators
closed while building, or the Gradle worker can time out. A first build takes about
45 minutes (downloads and C++); later builds take a few minutes.

The generated project signs release builds with the debug keystore, which is fine for
sideloading. For Google Play, create your own upload keystore and configure
`signingConfigs.release` (see https://reactnative.dev/docs/signed-apk-android).

## Architecture

```
App.tsx                  providers, fonts, splash hand-off, navigation container
src/theme/               semantic color tokens (light + dark), type scale, ThemeProvider
src/components/ui/       design-system primitives (Button, Card, TextField, Switch,
                         Segmented, Chip, badges, skeletons, states, BottomSheet,
                         ConfirmDialog, ToastHost, progress, layout)
src/components/charts/   SVG + Reanimated charts (SeverityBar, DonutChart, RunTimeline)
src/components/domain/   rows and blocks shared by screens (sessions, jobs, findings…)
src/components/form/     form controls (NumberStepper, OptionRow, ProviderPicker, StepDots)
src/api/                 typed client, endpoints, SSE client, stream reducer, run payloads,
                         TanStack Query hooks
src/store/               Zustand stores (settings, tracked runs, activity, presets, toasts)
src/hooks/               live job stream, job watcher, launch run, clock, network
src/navigation/          native stack + bottom tabs, custom tab bar, typed routes
src/screens/             connect, home, runs, new test (quick + studio), monitor,
                         findings, session (+ AI report, screenshot viewer), activity,
                         settings
```

Server state lives in TanStack Query, keyed by server URL so switching servers never
mixes caches. Polling is adaptive: `/api/jobs` refreshes every 3 s while a job is
active and every 15 s otherwise. App-level state (settings, presets, activity, runs
started from this device) uses Zustand persisted to AsyncStorage. Target-site
credentials in presets are stored only in the OS keychain/keystore (`expo-secure-store`).

## Backend contract

Endpoints used (all verified against `server.py`):

| Purpose | Endpoint |
| --- | --- |
| Connection check, capacity | `GET /api/server-config`, `PATCH /api/server-config` |
| Start a run | `POST /api/run` (body as built by `_build_config`) |
| Live events | `GET /api/stream/<job_id>` (SSE) |
| Job status | `GET /api/status/<job_id>`, `GET /api/jobs` |
| Stop | `POST /api/stop/<job_id>` |
| Sessions | `GET /api/sessions`, `GET /api/session/<domain>/<id>` |
| AI analysis | `POST /api/session/<domain>/<id>/analyze` |
| Files, reports | `GET /files/<path>`, `GET /session/<domain>/<id>/ai-report?print=1` |

Notes on how the client works with the API as it is:

- **SSE.** React Native `fetch` can't stream response bodies, so `src/api/sse.ts`
  reads `XMLHttpRequest` incremental responses. The server sends no event ids and
  replays its whole event buffer on every connection, so `useJobStream` de-duplicates
  by position after reconnecting. Streams pause while the app is in the background
  and resume on foreground.
- **Finding counts.** Live finding events come from console output, and the console
  reporter prints every finding again in its final summary. The monitor stops counting
  once that summary starts, and the saved session report is the source of truth.
- **Session list cache.** `/api/sessions` is cached for 60 s unless a `domain` filter
  is passed, which makes the server rebuild the list. The app uses that to show
  finished runs immediately.
- **Page metrics.** `/api/session/...` doesn't include the per-page `pages` array.
  The app reads it from the JSON report served at `/files/...json`, and falls back to
  grouping findings by URL.
- **Auth payloads.** The client sends `auth_url`, `username`, `password`, the selectors,
  `cookies` (a list of cookie objects) and `headers` (a dict), which are the fields
  `_build_config` reads. HTTP Basic is sent as an `Authorization` header.
- **Notifications.** The Activity tab is an in-app feed recorded while the app runs.
  The server has no push service, so the app doesn't offer OS push notifications.

## Networking

- iOS: `NSAllowsLocalNetworking` permits plain HTTP to local-network servers only.
- Android: `usesCleartextTraffic` is enabled because the Flask server serves HTTP.
  When the server is reachable from the internet, put it behind HTTPS. The app shows
  a warning for plain-HTTP addresses outside private networks.
- The server has no authentication; anyone who can reach it can start runs.
