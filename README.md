# MealMate

MealMate is a recipe discovery and collaborative meal-planning app. The MVP starts with
individual discovery: one recipe at a time, swipe right to save a recipe to your personal saved
recipes, and swipe left to skip it for the current session.

Shared spaces and collaborative meal planning are part of the MVP. Collaborative discovery,
group voting, and recipe matching are explicitly out of scope.

## Status

This repository currently contains **Project Foundation** and **Authentication & Personal
Space**. Sign up, email confirmation, sign in, profile creation, personal space creation, a
protected dashboard, and sign out are implemented.

Recipes, discovery, Shared Space invitations, and meal planning are not implemented yet.

## Stack

- pnpm workspaces + Turborepo
- React + TypeScript + Vite
- React Router
- TanStack Query
- Zustand
- Tailwind CSS
- React Hook Form + Zod
- Supabase (browser client + Postgres with RLS)
- Vitest + Testing Library
- pgTAP (database integration tests)
- ESLint + Prettier

## Prerequisites

- Node.js `>=22.22.0`
- pnpm `>=10`
- Docker (for the local Supabase stack)

## Getting started

```bash
pnpm install
cp .env.example .env
```

For a local-first setup, start the isolated Supabase stack and copy its URL and publishable key
into `.env`:

```bash
pnpm supabase start
pnpm supabase status
pnpm dev
```

The web app runs at `http://localhost:5173`.

> This repository uses `project_id = "meal-mate"` and non-default ports (`54331` API, `54332`
> database, `54333` Studio, `54334` Mailpit) so it does not collide with other local Supabase
> projects on the same machine. Never point one project's CLI commands at another project's
> stack.

## Authentication

See [authentication setup and verification](docs/authentication.md) for password
rules, email resend/recovery, PKCE callbacks, Google OAuth setup, and isolated
Auth integration tests. Google OAuth stays unavailable until its provider and
`VITE_GOOGLE_AUTH_ENABLED` are configured.

The auth flow covers:

1. **Sign up** at `/signup` with display name, email, and password.
2. **Email confirmation** at `/auth/callback`. Locally, confirmation emails are captured by
   Mailpit at `http://127.0.0.1:54334`.
3. **Sign in** at `/login`.
4. **Dashboard** at `/dashboard`, which is protected and shows the signed-in user's profile and
   personal space.
5. **Sign out** from the header.

Protected routes redirect unauthenticated visitors to `/login`, preserving the intended path.
Signed-in users are redirected away from `/login` and `/signup`.

The browser uses `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the public
`VITE_GOOGLE_AUTH_ENABLED` feature flag. A service-role key or Google Client Secret
must never be placed in the web app.

## Scripts

Run from the repository root:

| Command             | Description                                     |
| ------------------- | ----------------------------------------------- |
| `pnpm dev`          | Start workspace development tasks               |
| `pnpm build`        | Type-check and build the web app                |
| `pnpm lint`         | Lint every workspace package                    |
| `pnpm typecheck`    | Strict TypeScript checks for every package      |
| `pnpm test`         | Run unit and UI tests                           |
| `pnpm test:db`      | Run pgTAP database tests against local Supabase |
| `pnpm format`       | Format the repository with Prettier             |
| `pnpm format:check` | Check formatting without writing                |
| `pnpm check`        | Run lint, typecheck, and tests in sequence      |

## Database

Migrations live in `supabase/migrations` and are applied in filename order.

| Table           | Purpose                                                          |
| --------------- | ---------------------------------------------------------------- |
| `profiles`      | One row per auth user. `display_name`, optional `avatar_url`.    |
| `spaces`        | `PERSONAL` or `SHARED`. `created_by` references `profiles`.      |
| `space_members` | `OWNER`, `ADMIN`, or `MEMBER`. Unique per `(space_id, user_id)`. |

### Automatic initialization

An `after insert` trigger on `auth.users` calls `private.initialize_new_user()`, which
atomically creates:

- the user's `profiles` row,
- exactly one `PERSONAL` space,
- an `OWNER` membership for that space.

The user id always comes from `auth.users.id`, never from client-supplied metadata. A missing or
blank `display_name` falls back to the email prefix, then to `MealMate User`.

### Enforced invariants

- One `PERSONAL` space per user (partial unique index on `spaces.created_by`).
- One `OWNER` per space (partial unique index on `space_members.space_id`).
- Every space must have an `OWNER` before the transaction commits (deferred constraint triggers).
- Personal spaces reject additional members and cannot be demoted or transferred.
- Personal spaces cannot be deleted while their auth user exists. Deleting the
  auth account still cascades through its profile, spaces, and memberships.
- Space `type` and `created_by` are immutable.
- Membership identity fields (`space_id`, `user_id`) are immutable.

### Row Level Security

RLS is enabled on all three tables. Browser roles have no direct `INSERT` or `DELETE` grants;
profile and personal-space creation happens only through the auth trigger.

| Role            | Access                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| `authenticated` | Read own profile; read spaces and memberships for spaces they belong to. |
| `authenticated` | Update only their own `display_name` and `avatar_url`.                   |
| `anon`          | No table access.                                                         |

A `private.is_space_member(uuid)` helper keeps space and membership policies non-recursive. It is
`SECURITY DEFINER` with `set search_path = ''`, `EXECUTE` revoked from `PUBLIC`, and granted only
to `authenticated`.

Trigger functions deny execution to `PUBLIC`, `anon`, and `authenticated`;
the membership helper is the only private function executable by `authenticated`.

### Local database tests

```bash
pnpm supabase start
pnpm test:db
```

`supabase/tests/database/authentication_and_spaces.test.sql` runs pgTAP tests inside a rolled-back
transaction. It covers trigger behavior, safe display-name fallbacks, duplicate personal spaces,
duplicate owners, personal-space member rejection, missing owners, RLS visibility, cross-user
profile updates, unauthorized membership writes, and role escalation.

For a fresh migration rehearsal without touching any existing local database:

```bash
pnpm test:db:isolated
```

The Node.js harness (`scripts/test-db-isolated.mjs`) uses built-in modules and
requires no Python installation. It rejects remote Docker contexts and all
non-Unix-socket `DOCKER_HOST` endpoints before creating resources, then pins Docker
and Supabase commands to the validated local endpoint.

This creates its own temporary PostgreSQL 17 Docker container, bound only to
loopback port 5432 (and refuses to run if that port is occupied). It runs
`pnpm test:db --db-url ...` against
both a fresh install and an upgrade from committed Task 02 (`0e416b7`), verifies
existing rows survive the upgrade, and tests actual deferred constraint failures
at `COMMIT`. It removes only the container it created, including its temporary
volumes. Creation and startup are separate: the owned container ID is recorded
before startup, and cleanup runs in `finally`, including after startup failure.
If cleanup also fails, the original error is retained and the cleanup failure is
reported separately. Snapshots are compared per table in primary-key order.
The Supabase PostgreSQL image must be available locally or downloadable, and the
historical commit `0e416b7` must exist in the checkout (including CI clones).
This is a database rehearsal; it does not exercise GoTrue, email delivery, or a
browser against a full isolated Supabase stack.

Run `pnpm test:tooling` for Node tests of endpoint rejection and cleanup behavior.
To exercise a real temporary-container startup failure and its cleanup, run
`pnpm test:db:isolated --simulate-startup-failure`; a nonzero exit is expected.
No existing container is used or removed. A daemon outage or force-killing the
process can prevent cleanup; any cleanup failure includes the owned container ID.

### Task 02 migration compatibility

The initial migration now enables deny-by-default RLS and establishes minimal
browser grants in the same transaction as table creation. The original policy
migration and all four original version identifiers remain in place. Until the
policy migration runs, authenticated reads return no rows.

The new `20261117120000_harden_identity_and_spaces.sql` migration upgrades
databases that already recorded the four original migrations. It installs the
deletion guard and reasserts RLS and function/table privileges without replacing
existing identity or space data. Existing databases do not need an old migration
replayed, a migration-history repair, or a reset. The initial-file change is only
for fresh installs; it cannot retroactively eliminate an earlier exposure window.
Do not use this approach to rewrite migrations already deployed to Cloud.

Migration `20261129120000_backfill_existing_auth_users.sql` provisions accounts
that predate the signup trigger. It fills in missing profiles, personal spaces
and their creator's OWNER memberships in one transaction. Existing display names,
avatars and space names are preserved. The isolated rehearsal covers legacy
accounts, partial records and a second run with no changes.

Before Cloud deployment, verify the dedicated project and its migration history.
After deployment, check that `accounts_missing_setup` is zero before enabling the app:

```sql
select count(*) as registered_user_count,
       count(*) filter (where m.id is null) as accounts_missing_setup
from auth.users u
left join public.profiles p on p.id = u.id
left join public.spaces s on s.created_by = p.id and s.type = 'PERSONAL'
left join public.space_members m
  on m.space_id = s.id and m.user_id = u.id and m.role = 'OWNER';
```

Verify Cloud function owners can bypass membership RLS, keep `private` out of exposed API schemas, and
configure email confirmation, password requirements, SMTP, production redirects,
and SPA fallback routes. Local `config.toml` does not apply these Cloud settings.

### Deploying migrations to Supabase Cloud

Link the dedicated MealMate project and preview its pending migrations:

```bash
pnpm supabase login
pnpm supabase link --project-ref hhuxyrauhnxvncjyzzer
pnpm supabase db push --remote --dry-run --skip-vault
```

After reviewing the target and migration list, deploy the approved migrations
with `pnpm supabase db push --remote --skip-vault` and run the account check above.

Also configure the Cloud project's Auth settings:

- **Site URL:** `https://<your-production-domain>`
- **Additional redirect URL:** `https://<your-production-domain>/auth/callback`

## Structure

```text
meal-mate/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   │   ├── layouts/       # Application shell and navigation
│       │   │   ├── providers/     # Query client and auth providers
│       │   │   └── router/        # Route configuration
│       │   ├── components/        # Small shared UI components
│       │   ├── features/
│       │   │   ├── auth/          # Auth API, provider, guards, pages, tests
│       │   │   ├── dashboard/     # Protected profile/personal-space view
│       │   │   └── home/          # Public landing page
│       │   ├── lib/
│       │   │   └── supabase/      # Reusable Supabase browser client
│       │   ├── stores/            # Zustand client/UI state
│       │   ├── styles/            # Tailwind entry point
│       │   ├── test/              # Vitest setup and render helpers
│       │   └── main.tsx
│       ├── index.html
│       ├── package.json
│       └── vite.config.ts
├── packages/
│   └── contracts/
│       ├── src/index.ts           # Shared types and Zod schemas
│       └── package.json
├── supabase/
│   ├── config.toml                # Isolated local Supabase configuration
│   ├── migrations/                # Versioned SQL migrations
│   └── tests/database/            # pgTAP integration tests
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── .env.example
├── .gitignore
└── README.md
```

## Architecture notes

- **Feature-based frontend.** Business features belong in `apps/web/src/features`. App-wide
  routing, providers, and layouts stay in `src/app`.
- **Authentication organization.** Within `features/auth`, `api/` contains Supabase calls,
  `hooks/` coordinates sign-in/sign-up/sign-out, `session/` owns the auth context and
  provider, and `guards/` protects routes. Pages and reusable auth UI stay in
  `pages/` and `components/`; error-message helpers live in `utils/`. Tests stay
  beside their implementation. The shared-contract validation test remains at
  the feature root. Smaller features do not need these folders until they grow.
- **Shared contracts.** `@meal-mate/contracts` exports TypeScript source directly. This is the Vite
  internal-package pattern: no separate build or watch process is needed for local development.
- **Supabase.** `lib/supabase/client.ts` exposes a lazy singleton via `getSupabaseClient()`. It fails
  with a clear message when environment variables are missing, without breaking routes that do not
  use it.
- **Auth state.** `AuthProvider` loads the current session and subscribes to auth changes. Route
  guards consume the same context, so protected and guest-only routes stay in sync with sign in and
  sign out.
- **Environment variables.** Only public browser values are exposed through Vite:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`

  Never put a Supabase service-role key in the web app.

- **Tailwind CSS v4.** Configured through the `@tailwindcss/vite` plugin; there is no
  `tailwind.config.js`.
- **TypeScript.** Pinned to `~6.0.3` because the current `typescript-eslint` release supports
  TypeScript `<6.1.0`. Revisit when typescript-eslint adds TypeScript 7 support.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:db   # requires the local Supabase stack
```
