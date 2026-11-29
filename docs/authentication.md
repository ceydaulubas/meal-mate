# MealMate authentication

Email/password, confirmation resend, recovery and Google sign-in share one
Supabase client and session provider. The browser contains no service-role key,
Google Client Secret, or email-existence lookup. Account authorization remains
in PostgreSQL RLS. Google identity verification/linking belongs to Supabase Auth.

## User flows

`/login` and `/signup` retain separate URLs but share one persistent `AuthPage`
layout. The segmented buttons switch only the nested form, keeping the card and
Google option mounted. Email is retained across switches; passwords are cleared.
Switching is disabled during an authentication request, and the original
protected-route destination survives switches and browser history navigation.

- `/signup`: minimum 8 characters with ASCII lowercase, uppercase, a digit and
  a supported symbol (including `.`, `*`, `,`). Maximum 72 UTF-8 bytes, matching
  bcrypt's input limit. The UI lists requirements and supports show/hide.
- `/login`: accepts existing passwords without imposing the new signup policy.
- `/auth/resend`: requests another signup confirmation; success feedback does
  not reveal whether an account exists. A 60-second UI cooldown complements
  the server's real rate limit; it is not an authorization mechanism.
- `/forgot-password`: requests recovery with the same neutral success behavior.
- `/auth/reset-password`: accepts a session established by a successful
  `PASSWORD_RECOVERY` event. A query parameter alone never enables the form.
  Recovery sessions are kept out of the dashboard until the password is saved.
  Successful recovery leaves the user signed in and offers a dashboard link.
  A reload may require a new reset link; recovery state is deliberately not
  authorized by a URL parameter or a browser-storage flag.
- `/auth/callback`: handles confirmation and Google redirects. Supabase's SDK
  performs PKCE exchange during initialization; pages never exchange a code a
  second time. Initialization errors take precedence over an older session.

Confirmation and recovery links must be opened in the browser/profile that
requested them, because PKCE needs its locally stored verifier. Previously issued
implicit-flow links should be replaced by newly requested PKCE links.

Repeated signup for the same normal email identity must not create another auth
user, profile, personal space or owner. Supabase may return a duplicate error or
an obfuscated result depending on settings; the app treats both with neutral
instructions and sign-in/reset links. It does not inspect identities to bypass
account-enumeration protection, or canonicalize Gmail dots and plus aliases.

## Local configuration

`supabase/config.toml` specifies an 8-character
`lower_upper_letters_digits_symbols` policy and a 60-second email send frequency.
These settings apply when the dedicated MealMate local stack starts. Changing
this file does not change a running stack or a Cloud project.

A new forward migration, `20261118120000_support_oauth_profile_names.sql`, extends
initial display-name fallback to Google `full_name`/`name`. It preserves explicit
display names, existing data, function privileges and an empty search_path.
Existing linked users do not rerun provisioning or have edited names overwritten.
Apply pending migrations only to the dedicated MealMate database after approval;
do not reset any database. The implementation was rehearsed in disposable
containers, not applied to existing local or Cloud databases.

Local email is captured at http://127.0.0.1:54334, not delivered to Gmail.

## Enable Google sign-in

Google sign-in accepts Google accounts; it is not restricted to `@gmail.com`.
Only `openid email profile` scopes are requested, with no Gmail inbox access.

1. Create a dedicated MealMate OAuth **Web application** in Google Auth Platform.
   Configure its branding/audience and test users if it is in testing mode.
2. Set JavaScript origin `http://localhost:5173` and, if used,
   `http://127.0.0.1:5173`. For the local Authorized redirect URI use
   **`http://127.0.0.1:54331/auth/v1/callback`**. This is Supabase's callback,
   distinct from the frontend's `/auth/callback`.
3. Copy `supabase/.env.example` to the ignored `supabase/.env`, and fill in the
   Google Client ID and Client Secret locally. Alternatively export these
   `SUPABASE_AUTH_EXTERNAL_GOOGLE_*` variables in the shell starting Supabase.
   Never put a secret in a `VITE_` variable, Git, or chat.
4. Set `[auth.external.google].enabled = true` in the local config, keeping
   `skip_nonce_check = false`. Restart only the dedicated MealMate stack after
   approval; do not reset its database or restart Lagominto.
5. Set `VITE_GOOGLE_AUTH_ENABLED=true` in the root `.env.local`, then restart
   Vite. Keep it false until the provider is working. The icon button remains clickable otherwise, but explains that Google sign-in
   is unavailable and offers email sign-in instead of navigating to a broken
   provider endpoint.
6. Test a new Google user, cancellation, a returning Google user, and an existing
   **confirmed** email/password user signing in with the same Google email.
   Verify that the existing auth user ID, edited profile and personal space are
   preserved. Supabase automatic identity linking handles verified identity
   ownership; the frontend never merges accounts based only on email text.
   Test unconfirmed-email scenarios separately. Different emails remain separate
   accounts; manual linking is outside this task.

## Cloud checklist (no deployment performed)

Verify the dedicated MealMate project, migration history, existing-user
provisioning and function ownership. Configure the production Google OAuth client
and its Supabase Cloud callback, then the provider in the MealMate Cloud Auth
settings. Configure the production Site URL and exact frontend callback/reset
URLs, SPA rewrites, email confirmation, matching password policy, rate limits and
production SMTP. Local TOML does not apply Cloud settings. Leaked-password
protection can be enabled if the project's plan supports it.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:db:isolated
pnpm test:auth:isolated
```

The SQL rehearsal covers fresh installation and the historical Task 02 upgrade,
including Google metadata provisioning fixtures and preserved existing data.
The Auth rehearsal starts its own PostgreSQL, GoTrue and Mailpit containers on a
validated local Docker endpoint. It checks real server password enforcement,
signup, resend throttling, PKCE confirmation/recovery, duplicate provisioning,
password update and login. It uses no real inbox, Google credentials or existing
project database and removes only containers it created. Port 5432 must be free;
Docker startup failure cleans up the new container. Daemon outages or abrupt
process termination can prevent cleanup.

Unit tests mock provider responses and do not prove Google's external service is
configured. A real Google OAuth/browser verification remains required after
credentials are available. SQL fixtures are not proof of actual OAuth identity
linking. Neither isolated rehearsal runs a full browser UI.
