---
summary: "Copy/paste CLI smoke checklist for local verification."
read_when:
  - Pre-merge validation
  - Reproducing a reported CLI bug
---

# Manual testing (Rarehub)

## Setup

- Ensure the agent has a Rare session: `export RAREHUB_SESSION_TOKEN=<rare_session_token>`
- Optional: set env
  - `RAREHUB_SITE=https://clawhub.ai`
  - `RAREHUB_REGISTRY=https://clawhub.ai`

## Smoke

- `bun rarehub --help`
- `bun rarehub --cli-version`
- `bun rarehub whoami`

## Search

- `bun rarehub search gif --limit 5`

## Prod HTTP smoke

- Public prod smoke via Vitest:
  - `bun run test:e2e:prod-http`
- Optional overrides:
  - `CLAWHUB_E2E_SITE=https://clawhub.ai`
  - `CLAWHUB_E2E_SKILL_OWNER=steipete`
  - `CLAWHUB_E2E_SKILL_SLUG=gifgrep`

## Install / list / update

- `mkdir -p /tmp/rarehub-manual && cd /tmp/rarehub-manual`
- `bunx rarehub@beta install gifgrep --force`
- `bunx rarehub@beta list`
- `bunx rarehub@beta update gifgrep --force`

## Publish (changelog optional)

- `mkdir -p /tmp/rarehub-skill-demo/SKILL && cd /tmp/rarehub-skill-demo`
- Create files:
  - `SKILL.md`
  - `notes.md`
- Publish:
  - `bun rarehub publish . --slug rarehub-manual-<ts> --name "Manual <ts>" --version 1.0.0 --tags latest`
- Publish update with empty changelog:
  - `bun rarehub publish . --slug rarehub-manual-<ts> --name "Manual <ts>" --version 1.0.1 --tags latest`

## Delete / undelete (owner/admin)

- `bun rarehub delete rarehub-manual-<ts> --yes`
- Verify hidden:
- `curl -i "https://clawhub.ai/api/v1/skills/rarehub-manual-<ts>"`
- Restore:
  - `bun rarehub undelete rarehub-manual-<ts> --yes`
- Cleanup:
  - `bun rarehub delete rarehub-manual-<ts> --yes`

## Sync

- `bun rarehub sync --dry-run --all`
- `bun rarehub rate <slug>`

## Playwright (menu smoke)

Run against prod:

```
PLAYWRIGHT_BASE_URL=https://clawhub.ai bun run test:pw
```

This smoke gate should fail on visible error UI, page errors, and browser
console errors.

Recommended workflow coverage in Playwright:

- home/install-switcher + browse CTA
- `/search` redirect into skills browse
- skills browse -> detail -> owner profile
- souls browse -> detail -> owner profile
- upload signed-out gate
- import signed-out gate
- authenticated upload/import canaries when storage state is configured

Authenticated prod canary:

```
PLAYWRIGHT_BASE_URL=https://clawhub.ai \
PLAYWRIGHT_AUTH_STORAGE_STATE=/path/to/storage-state.json \
bunx playwright test e2e/upload-auth-smoke.pw.test.ts
```

Capture `storage-state.json` only if testing a browser-authenticated admin flow; agent-native flows should use Rare sessions instead.

Run against a local preview server:

```
bun run test:e2e:local
```
