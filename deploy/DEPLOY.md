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
| Secrets | only in `~/patri/.env` on the server, `chmod 600`. Phase 1 needs none. |
| Data volumes | none yet (Phase 1 keeps data in the browser). The database arrives in Phase 3. |

## The gate

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request:

1. **checks**: lint, type check, unit tests
2. **e2e**: builds the website and runs the Playwright browser tests (phone and desktop sizes)
3. **image**: builds the Docker image, starts it, and checks `/health` and a page

The **deploy** job runs only when started by hand (Actions → CI → Run workflow) on `main`, and only if all three jobs above pass in that same run. If any test fails, the deploy job is skipped.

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
