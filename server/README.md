# Run Ebbflow with sync

Docker Compose serves the app and API on one origin. PostgreSQL stores accounts, sessions and synced collections in the named `data` volume. The database has no published port. You can still use the static app without a server or an account.

## Configure

1. Copy `.env.example` to `.env` in the repository root. Generate three independent values for `POSTGRES_PASSWORD`, `APP_PASSWORD` and `BETTER_AUTH_SECRET`. Run `node -p "crypto.randomBytes(32).toString('hex')"` once for each. Keep this file private. The database creates its roles on first startup only.
2. Set `SITE_URL` to your public origin without a trailing slash. The local default is `http://localhost:4173`. For a public deployment, terminate HTTPS at a reverse proxy on the host and forward all paths to the loopback port. Preserve the host and set the forwarded scheme and client IP from trusted proxy information. Allow request bodies up to 16 MiB.
3. Configure at least one sign-in method in `.env`. The app lists only configured methods.

| Method                                                              | Settings                                                                                          | Registered callback for local development        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [Google](https://better-auth.com/docs/authentication/google)        | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` from a Web application OAuth client                    | `http://localhost:4173/api/auth/callback/google` |
| [GitHub](https://better-auth.com/docs/authentication/github)        | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` from a GitHub OAuth app                                | `http://localhost:4173/api/auth/callback/github` |
| [Email magic link](https://better-auth.com/docs/plugins/magic-link) | `SMTP_URL` (e.g. `smtps://user:password@smtp.example.org:465`) and a verified `MAIL_FROM` address | The email links to the configured origin         |

For deployment, replace the local origin in each callback with the exact HTTPS origin. Register that origin with Google too. URL-encode SMTP credentials. Never put secrets in Vite variables. Configuring a provider enables public signups through that provider. Restrict network access for a private instance.

## Start

Run `docker compose up -d --build` from the repository root. Check `docker compose ps` and open `/app` at your site. Better Auth runs its migrations on startup, then the API applies `server/schema.sql`. Use `docker compose down` to stop. Keep the volume and back up PostgreSQL before upgrades. Removing the volume destroys accounts and synced collections.

Open **บัญชีและซิงก์**, sign in, and explicitly enable merging on each browser profile. Sign-out stops sync and leaves local data in place. Use a separate browser profile per account. A replacement restore pauses sync until you choose to merge again. Export a JSON backup first.

## Data model

The server takes the account ID from the session. A transaction-local setting scopes [PostgreSQL row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) to that account. The application role has no superuser or RLS bypass privilege. Partitions mirror the six collection stores. Updates compare client timestamps, with the server retaining ties. Keep device clocks accurate. A per-account transaction lock and increasing server revisions prevent missed changes across pages, including imports of old answers.

Reviews are append-only by ID. Undo adds a cancellation record and restores the card. If both devices answer the same card offline, both answers survive and the later card state wins. Soft deletes, history and previously uploaded files remain on the server. Media cleanup removes unused files locally. Data is readable by the server operator. Sync does not replace backups.

## Test without external providers

Use a separate project and a fresh `.env.test` with different credentials, `APP_PORT=44173`, `SITE_URL=http://localhost:44173`, `SMTP_URL=smtp://mail:1025` and `MAIL_FROM=test@example.test`. Leave the OAuth variables empty or use dummy values in both pairs to test redirect generation. The local Mailpit inbox holds test sign-in links. Only use fake addresses.

```sh
docker compose -p ebbflow-check --env-file .env.test -f compose.yaml -f server/test.yaml up -d --build
node tests/sync.mjs
docker compose -p ebbflow-check --env-file .env.test -f compose.yaml -f server/test.yaml down
```

The test uses the root Playwright installation and its Chromium shell. It verifies offline review, reconnect, repeated pulls and rejection of a different account's request.
