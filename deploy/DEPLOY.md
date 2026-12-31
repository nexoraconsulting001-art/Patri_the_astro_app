# Deploying Patri

Follows Pardhan's `Deployment-Guide.md`. **Golden rule: before every deploy, Claude asks which server it goes to.** Nothing here runs on its own.

| Item | Value |
|---|---|
| Server | personal-vm (Oracle, Mumbai, Arm) — confirmed by Pardhan 2026-12-15 |
| Docker project name | `patri` |
| Local port | `8160` (next free port in the guide's register), bound to `127.0.0.1` |
| Health check | `GET /health` returns 200 `ok` |
| Restart policy | `unless-stopped` |
| Resource limits | none (the guide's rule) |
| Secrets | only in `~/patri/.env` on the server, `chmod 600` |
| Data volumes | `patri_patri-db` (accounts database), only when accounts are on |

## The gate

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request:

1. **checks**: lint, type check, unit tests
2. **e2e**: builds the website and runs the Playwright browser tests (phone and desktop sizes)
3. **engine** and **accounts**: calculations, access rules, credits, and real sign-in in a browser against a stand-in for Google
4. **image**: builds the Docker image, starts it, and checks `/health` and a page

The **deploy** job runs only when started by hand (Actions → CI → Run workflow) on `main`, and only if all the jobs above pass in that same run. If any test fails, the deploy job is skipped.

## First-time setup on personal-vm (once, needs Pardhan's go-ahead)

```bash
# 1. Get the code (the repository is private: add a read-only deploy key to GitHub first)
git clone git@github.com:nexoraconsulting001-art/patri_the_astro_app.git ~/patri
cd ~/patri
cp .env.example .env && chmod 600 .env

# 2. Build, start and check
./deploy/deploy.sh main

# 3. Publish the site through Caddy (domains are on hold, so use an sslip.io address like the other apps)
sudo /usr/local/bin/add-site.sh <address> 8160 --app patri --purpose "Patri astrology app, test website"

# 4. Add the port to the guide's table: Patri | Personal | personal-vm | patri | 8160 | <address> | /health
```

## Every later deploy

Either run `./deploy/deploy.sh main` on the server, or start the deploy job in GitHub Actions after adding these repository secrets (Settings → Secrets and variables → Actions):

- `VM_HOST`: the server's address (kept out of the repository)
- `VM_USER`: `ubuntu`
- `VM_SSH_KEY`: a private key allowed to log in, used only for deploys

Protect the `personal-vm` environment in GitHub (Settings → Environments) with Pardhan as required reviewer, so each deploy also waits for his approval.

## Safety (guide section 7)

- Stop with `docker compose -p patri stop`. Never `down`, `down -v`, any `prune`, or `--remove-orphans`.
- `deploy.sh` keeps the previous image as `patri-web:rollback`. Roll back with
  `docker tag patri-web:rollback patri-web:latest && docker compose -p patri up -d`.
- A deploy means a short restart of this app only; other apps are not touched.

## Engine service

Since engine 0.9.0 the compose project has two services: `web` (nginx + the
app) and `engine` (the calculation API, no published port; nginx proxies
`/api/` to it). The engine image downloads NASA JPL `de440s.bsp` (~32 MB)
while building. `deploy.sh` keeps both images as `:rollback` and checks
`/health` and `/api/health`. Secrets (e.g. `ANTHROPIC_API_KEY`) go in the
server's `.env`.

## Accounts: sign-in and saved data

Off until switched on, so deploying this code alone changes nothing for visitors.

### Google keys (Pardhan, once)

1. Open https://console.cloud.google.com and create a project named `Patri`.
2. **Google Auth Platform → Branding**: app name `Patri`, your support email.
3. **Audience**: External. While it says "Testing", only the test users you list can sign in; press **Publish app** to open it to everyone.
4. **Clients → Create client**: type **Web application**. Authorised redirect URI, exactly:
   `https://<site address>/api/auth/google/callback`
5. Copy the client ID and secret into `Keys.txt` as `GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_SECRET=`. Never in chat or the repository.

A new site address needs its own redirect URI in step 4 and a new `PATRI_BASE_URL`.

### Switch on (server)

```bash
cd ~/patri
./deploy/setup-accounts.sh https://<site address>   # makes the database password and backup key in .env
# add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env
./deploy/deploy.sh <commit>
curl -s https://<site address>/api/health           # "accounts":true
```

The engine creates and updates its tables when it starts. To switch off, set
`EXPO_PUBLIC_ACCOUNTS=false`, remove `DATABASE_URL` and deploy; the data stays in the volume.

People who used the test site before start afresh: what their browser held was sample data.

### Backups

- Nightly cron (register it with `cron-status` like the others): `cd ~/patri && ./deploy/backup-db.sh`.
  Each file is encrypted, opened again as a check, and kept for 14 days in `~/patri-backups`.
- **Keep `PATRI_BACKUP_KEY` somewhere other than the server.** Without it no backup can be opened.
- The files are on the same server as the database. Before public launch, also copy them elsewhere.
- Restore into a new database, look at it, then switch: `./deploy/restore-db.sh <file> patri_restored`,
  change the name at the end of `DATABASE_URL`, `docker compose -p patri up -d engine`.
- After a restore, repeat the account deletions made since that backup. The engine's log has a line
  `account deleted: <id>` for each: `DELETE FROM patri.users WHERE id = '<id>';`

### Moving to a hosted Postgres (e.g. Supabase)

1. Create the project (Mumbai region) and copy its **session pooler** connection string.
2. `TARGET_URL='<connection string>' ./deploy/restore-db.sh <newest backup>`
3. Set `DATABASE_URL` to it, remove `COMPOSE_PROFILES`, deploy. No code changes.

### Who can see what

- Each request runs in the database as a role that can reach only the signed-in user's rows
  (row-level security), on top of the checks in the code.
- Sign-in uses Google's own page; Patri stores the name, email and Google's id for the person, never a password.
- The session is a random cookie that scripts cannot read; the database keeps only its hash. It lasts 60 days.
- Settings → Your account lets people download their data or delete the account at once.
  Copies in backups are gone after 14 days.
- Whoever has the server or `.env` can read the database. It is not encrypted field by field.
