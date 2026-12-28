# Tillsamanas Admin

The operations desk for reports, appeals, host reviews, moderator sessions and
the audit trail. It is a separate Next.js 15 app, not part of the member web
build.

## Stack

- Next.js 15 App Router, React 18, TypeScript (strict)
- Tailwind CSS, local UI components, no client-side data library
- Vitest + Testing Library for unit and security tests
- Playwright against a local moderation API stub for browser flows
- Node's `crypto` (AES-256-GCM) for the encrypted admin session cookie

## Run locally

Requirements: Node 22+, npm, and the backend moderation API on port 4000.

```bash
npm ci
cp .env.example .env.local
# Set a unique 32+ character ADMIN_SESSION_SECRET in .env.local
npm run dev
```

Open <http://127.0.0.1:3355>. The backend must be reachable at
`ADMIN_API_URL` (default `http://127.0.0.1:4000/api/v1/moderation`).

The backend must allowlist the **admin server's** egress IP in
`MODERATION_IP_ALLOWLIST`. The backend sees the admin server, not the operator's
browser, so do not add the operator's home or office IP for this flow. If the
admin server uses a proxy, add the proxy egress IP and set the backend's
`MODERATION_TRUSTED_PROXY_IPS` to that exact proxy range.

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_API_URL` | no | Moderation API base URL, including `/api/v1/moderation`. |
| `ADMIN_SESSION_SECRET` | production | 32+ random characters. Encrypts the admin cookie. Never expose it to the browser or commit it. |

Generate a secret with `openssl rand -base64 48`. The app refuses to seal a
session in production when the secret is shorter than 32 characters. In
production `ADMIN_API_URL` must use HTTPS unless it points at a loopback
address; the server refuses to send a bearer token over plain HTTP to a remote
host.

## Auth and security model

### Admin edge access

The backend allowlist controls only the server-to-server hop: the API sees the
admin server's egress address, not the operator's browser. The admin origin
itself must be restricted at the edge with a VPN, an SSO proxy or an ingress IP
allowlist. Do not expose the login page to the public internet and rely on the
backend allowlist alone.

The browser never holds a moderator bearer token.

### Role authority

The backend has one internal principal, `Moderator`; it does not use the member
role table. `GET /me` is the role authority. Every panel page calls
`requireModerator()`, which reads the encrypted cookie and then asks the
backend for `/me`. A missing or expired token redirects to sign-in; a `403` or
a response without a moderator identity redirects with `denied=1`. The BFF
forwards only allowlisted paths, and the backend applies `requireModerator` to
every one of them. A member token cannot reach this API. No role name or
permission list is hardcoded in the browser.

1. `POST /api/session/login` forwards the email and password to the backend.
2. The backend returns a short-lived MFA challenge.
3. `POST /api/session/mfa` verifies the code, receives the moderator token and
   writes an AES-256-GCM encrypted, `HttpOnly`, `SameSite=Strict`, `Secure`
   cookie. The cookie has no readable payload for page script.
4. Authenticated pages call the admin BFF. `app/api/moderation/[...path]`
   checks the cookie, enforces a route allowlist and forwards the bearer token
   server-to-server.
5. A destructive action that returns `403 REAUTH_REQUIRED` opens the
   password + authenticator dialog, calls `/api/session/reauth`, then retries
   the action once. No token or password is kept after the request.

Additional controls:

- Every mutation checks `Origin`/`Host`; a cross-site form post is rejected
  with `403 CSRF_REJECTED`.
- Only `GET` and `POST` reach the proxy. The proxy only permits the routes the
  panel uses.
- Security headers set `frame-ancestors 'none'`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, a restrictive CSP in production and
  `X-Robots-Tag: noindex`.
- The UI ships in English and Persian (RTL) through `next-intl`; evidence and audit views are read-only.
- The panel uses a BFF because the backend's cookie is scoped to the API host
  and the moderation allowlist gates the API. Pointing the browser directly at
  the API would break the origin and cookie contract.

## Screens

| Route | Purpose |
| --- | --- |
| `/login` | Password + MFA sign-in. |
| `/overview` | Queue counts, SLA owners and response targets. |
| `/reports` | Newest, unread, urgent and overdue queues with keyset paging. |
| `/reports/[id]` | Report detail, explicit evidence view, mark read, resolve, dismiss. |
| `/enforcement` | Read-only member search by name, email or exact ID, direct suspension and event/message hide/restore. |
| `/appeals` | Suspension appeals with accept/reject and a decision note. |
| `/host-reviews` | Host requests with approve/reject. |
| `/home-cards` | Home page carousel cards: image, text in three languages, link, order and visibility. |
| `/home-members` | Home page member cards: photo, age, text in three languages and visibility. The page shows up to twelve in random order. |
| `/sessions` | Moderator session inventory and revocation. |
| `/audit` | Recent moderation actions and sign-in events. |

Report resolution of a `PROFILE` target also applies the suspension. Rejecting a
host review never clears an existing `canHostOverride`. An appeal accept returns
a conflict if the member was suspended again after the appeal was filed.

The `/enforcement` screen searches the real read-only `GET /users` moderation
endpoint by name, email or exact member ID. A result fills the member ID and
shows only the identity and suspension summary; the endpoint is not step-up
gated and writes no audit row. The panel then calls the real
`users/:id/(suspend|unsuspend)`, `messages/:id/(hide|restore)` and
`events/:id/(hide|restore)` routes. Every one of those mutation routes requires
a fresh second factor and is audited on the backend.

## Languages

The admin panel uses `next-intl` with two complete catalogs in `messages/en.json`
and `messages/fa.json`. The operator's choice is stored in the non-sensitive
`NEXT_LOCALE` cookie (`en` or `fa`) and can be changed from the language switch
on the sign-in page and in the panel shell. Without a saved choice, the panel
follows the browser's `Accept-Language` header and otherwise defaults to English. `/api/locale` validates the return
path and only redirects inside the admin origin. Persian pages render with
`dir="rtl"` and `lang="fa"`; dates and relative times follow the Persian
calendar and script. `tests/unit/i18n-catalog.test.ts` fails when a key is
missing, empty, has different placeholders, or contains untranslated Latin text
in the Persian catalog.

## Checks

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npx playwright install chromium   # once per machine
npm run test:e2e
```

`test:coverage` enforces 100% statements, branches, functions and lines on the
security-sensitive `lib` modules. The unit suite also checks the live
`requireModerator()` guard, each desk page's endpoint, the BFF's no-session,
CSRF and role refusals, and the route allowlist. `test:e2e` starts a local mock
API and the Next dev server; it covers sign-in, MFA, sign-out, a resolve action
with re-authentication, direct member/content enforcement and the 375 px shell.
It does not need backend credentials or a database; it is not a substitute for a
staging run against the real API.

The repository's `.github/workflows/dependency-security.yml` workflow runs on
every pull request, merge-queue check, push to `main`, daily schedule and manual
dispatch. It installs the lockfile with `npm ci --ignore-scripts --no-audit
--no-fund`, fails on any `npm audit --audit-level=low` advisory, runs
OSV-Scanner v2.8.1 against `package-lock.json`, and on public-repository pull
requests runs GitHub dependency review. Keep the `Dependency audit and OSV scan`
check required in branch protection and require branches to be up to date or
use a merge queue.

### Real backend proof

`npm run test:real-backend` starts the real backend beside the panel, using a
disposable PostgreSQL database. It creates a temporary moderator with a real
TOTP enrollment and a temporary member, then proves moderator login, member
search by email at desktop and 375px, selection of the real member id,
suspend/unsuspend of that selected member, the backend audit row for the
suspension, the suspended-login refusal, restored login, and rejection of a
member token by the moderation API and by the admin cookie guard. A Playwright
global teardown removes the temporary member and moderator, including their
sessions, devices, audit actions, auth events and queued mail, and fails the
test run if any residue remains. A shell trap repeats the cleanup if the run
fails before Playwright starts.

Member search calls `GET /moderation/users` from backend `main`
([backend PR #6](https://github.com/MorinoCode/Tillsamanas-backend/pull/6) is
merged). The CI job checks out backend `main`. When the endpoint is absent, the
real test fails with a message naming that checkout; it does not silently skip
the search assertions.

The script refuses a database that is not local or whose name does not contain
`proof` or `test`. It expects the backend checkout at `../backend` (override with
`BACKEND_DIR`) and an already-migrated database. If port 3355 is unavailable,
set `ADMIN_PORT` to a free port.

```bash
PROOF_DATABASE_URL='postgresql://proof:proof@127.0.0.1:5432/tillsamanas_proof?schema=public'
# Use a backend checkout of main:
cd ../backend
git switch main && git pull --ff-only
npm ci
npx prisma generate
# Once per disposable database:
DATABASE_URL="$PROOF_DATABASE_URL" npx prisma migrate deploy
cd ../admin
BACKEND_DIR='../backend' DATABASE_URL="$PROOF_DATABASE_URL" \
  npm run test:real-backend
```

## Deployment

Build the standalone image:

```bash
docker build -t tillsamanas-admin .
docker run --rm -p 3355:3355 \
  -e ADMIN_API_URL=https://api.example.com/api/v1/moderation \
  -e ADMIN_SESSION_SECRET="$(openssl rand -base64 48)" \
  tillsamanas-admin
```

Put the container behind TLS. In production the session cookie is `Secure`, so
plain HTTP cannot keep a session. The container listens on `0.0.0.0:3355` only
inside the container network; publish it through the TLS reverse proxy, not
directly to the internet. Add the proxy/admin egress address to the backend
moderation allowlist as described above, and restrict the admin origin itself
with a VPN or ingress IP allowlist. Set `ADMIN_API_URL` to the HTTPS API URL
(loopback HTTP is the only production exception).

Health check: `GET /login` returns the sign-in shell with `200`. It does not
call the backend and is safe for a container probe.
