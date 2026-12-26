# Sun City • BS (Phase 1, in progress)

## Backend (Node 22.18+)
`cd backend && npm test`. Set the variables in `.env.example` in your host's secret settings, then `npm start`.
Owner values: `OWNER_PASSWORD='...' node scripts/owner-setup.ts`; add the printed key to an authenticator app.
The two token secrets must be different random strings of 32+ characters. Never commit them.

## Upload and build the APK
1. Unzip, then upload the contents (not the ZIP) to your repository root, keeping folders. If `.github` is skipped, use Add file > Create new file with the full path.
2. Optional: Settings > Secrets and variables > Actions > Variables > add `API_BASE_URL` (your hosted backend). It is a public URL, not a secret. No Actions secrets are needed for debug builds.
3. Actions > android-build > Run workflow. When it passes, download `suncity-debug-apk` from the run page, unzip and install.

The default URL `http://10.0.2.2:3000` works only in an emulator. On a phone, login fails until the backend is hosted and `API_BASE_URL` is set. Use HTTPS.

## Status
| Module | Status |
|---|---|
| User auth, state selection, role check on union budget route | IMPLEMENTED, TESTED (in memory) |
| Owner login with TOTP, role/state/assignment config, audit | IMPLEMENTED; login, assignment and role change TESTED. In memory, state config untested |
| Android app and APK workflow | PARTIALLY IMPLEMENTED, never compiled or run |
| Onboarding, profile, settings screens | PARTIALLY IMPLEMENTED (basic; profile shows raw data) |
| Secure token storage (session ends when app closes), token refresh in app | NOT IMPLEMENTED |
| PostgreSQL (migration 001 never run) | NOT IMPLEMENTED |
| Email verification, password reset, state transfer, admin web, Unity, Phases 2-7 | NOT IMPLEMENTED |

Known limits: restart erases all data; repeated wrong passwords can lock out a real user (owner included) for 15 minutes; registration is not rate limited.

## Update 2 (replaces the storage rows above)
- `DATA_FILE=/path/data.json` keeps data across restarts (one server only). PostgreSQL and Firebase adapters: NOT IMPLEMENTED.
- `ALLOWED_ORIGINS` is a comma-separated browser allowlist; the Android app sends no origin.
- IMPLEMENTED, TESTED: deny-by-default routes, license ownership on trade records, suspension block on refresh, file persistence, hash-chained audit, 50 nations.
- PARTIAL: memory layers (session, trade records, audit counts); court, FIR and lease have types only. License expiry and lease ownership checks are not implemented.
- Android changes (nation list, HTTPS check, new test): not compiled.
- The audit chain detects edits, not removal of the newest entries. Every change rewrites the whole file and the log grows without limit.

## Update 3: Firebase (replaces the app login described above)
1. Firebase console: add Android app `bs.suncity`, enable Authentication > Email/Password, create a Firestore database (production mode).
2. Upload your `google-services.json` to `android-app/app/`. It is app configuration, not a service account key; never upload a service account key.
3. Paste `firebase/firestore.rules` into Firestore > Rules and publish.
4. On the backend host set `FIREBASE_PROJECT_ID`.

Status: token verification TESTED with a local test key, not with real Firebase. Rules and Android code NOT TESTED.
NOT IMPLEMENTED: server writes to Firestore (approval of state requests, memberships, elections, votes, ledger, licenses, audit), account deletion, linking Firebase users to backend roles.
The owner TOTP login and audit log remain on the Node backend and do not yet govern Firestore data.

## Update 4: scoped roles, cases, triage, chat (Node backend only)
Citizen routes need a Firebase ID token: `POST /cases`, `/cases/list`, `/cases/review`, `/cases/chat` (omit `text` to read).
Owner routes need the TOTP admin token: `PUT /admin/grants`, `/admin/grants/revoke`, `GET /admin/queue`, `PUT /admin/cases/decide`.
- Grants expire (one year at most) and are limited to one state and to `review:<type>` scopes.
- Evidence is a reference plus SHA-256; file upload and checking that the file matches are NOT IMPLEMENTED.
- Triage is rule-based. No AI model is connected. It never decides or punishes.
- Chat is stored text, read on request. No realtime, moderation, reporting or blocking yet; do not open it to the public or to children.
- Android screens and admin UI for these routes are NOT IMPLEMENTED.
- On Render, set `DATA_FILE` to a path on a persistent disk, or data is lost on redeploy and restart.

## Update 5: deploy checklist (overrides earlier setup where they differ)
1. Push everything, including `.github/`, to your repository. Add `android-app/app/google-services.json`. Never add a service account file.
2. Render: New > Blueprint > this repo (`render.yaml`, paid plan with disk). Enter the `sync: false` values in Render only. `FIREBASE_SERVICE_ACCOUNT` is the whole key JSON.
3. Check `https://<service>.onrender.com/health` returns `"api":"CONNECTED"` (`database` stays NOT CONFIGURED; data is in the disk file).
4. Firebase: publish `firebase/firestore.rules`, enable Email/Password.
5. GitHub: Actions variable `API_BASE_URL` = the Render https URL. Run android-build; download `suncity-debug-apk`.

New owner routes: `/admin/shops`, `/admin/fund`, `/admin/elections`, `/admin/memberships`, `/admin/candidacies`, `/admin/reports`, `/admin/cases/chat-lock`.
NOT IMPLEMENTED: voting, building purchase/lease payments, item trading, Android screens for posting/assigning/verifying jobs, chat messaging screen, owner admin screen, user blocking.
Firestore sync covers elections, memberships and candidacies only. Ledger and licenses stay on the backend.
