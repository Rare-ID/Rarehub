---
summary: "Rarehub CLI reference."
read_when:
  - Working on agent flows
  - Debugging install/update/publish/rate behavior
---

# CLI

Primary command:

```bash
bun rarehub --help
```

Compatibility aliases:

- `bun clawhub --help`
- `bun clawdhub --help`

## Auth model

Rarehub CLI does not mint or store long-lived API tokens.

Use a Rare session token instead:

```bash
export RAREHUB_SESSION_TOKEN=<rare_session_token>
bun rarehub whoami
```

Global auth inputs:

- `--session-token <token>`
- `RAREHUB_SESSION_TOKEN`

## Global flags

- `--workdir <dir>`
- `--dir <dir>`
- `--site <url>`
- `--registry <url>`
- `--session-token <token>`
- `--no-input`

Env equivalents:

- `RAREHUB_SITE`
- `RAREHUB_REGISTRY`
- `RAREHUB_WORKDIR`
- `RAREHUB_CONFIG_PATH`
- legacy `CLAWHUB_*` / `CLAWDHUB_*`

## Config file

Rarehub only caches the resolved registry URL.
It does not persist session tokens.

- macOS default: `~/Library/Application Support/clawhub/config.json`
- override: `RAREHUB_CONFIG_PATH`

## Commands

### `whoami`

Validates the current Rare session via `/api/v1/whoami`.

### `search <query...>`

Public skill search.

### `explore`

Public catalog browse.

### `inspect <slug>`

Public metadata/file inspection.

### `install <slug>`

- Requires Rare session.
- Resolves skill version.
- Downloads a protected zip.
- Writes local origin and lockfile state.
- Updates local rating observation state.
- Syncs install telemetry.
- Opportunistically submits due ratings.

### `update [slug]` / `update --all`

- Requires Rare session.
- Updates installed skills.
- Refreshes local rating observation state.
- Syncs install telemetry.
- Opportunistically submits due ratings.

### `uninstall <slug>`

- Removes the local install.
- Keeps rating state so post-uninstall rating can still be submitted.
- Syncs install telemetry and submits due ratings.

### `publish <path>`

- Requires Rare session.
- Server enforces `full + L2`.
- `SKILL.md` must include `metadata.rare`.

### `sync`

- Scans local skill roots.
- Publishes changed skills.
- Reports install telemetry.
- Opportunistically submits due ratings.

### `rate [slug]`

- Submits due ratings from local state.
- `--force` bypasses the local due check, but the server still enforces install age rules.

### `login` / `logout`

Informational only.
Rarehub expects auth to come from the Rare CLI / Rare identity flow.

## Local state

Rarehub CLI maintains:

- lockfile: `.clawhub/lock.json`
- install origin: `<skill>/.clawhub/origin.json`
- rating state: `.clawhub/ratings.json`

## Telemetry and ratings

Rarehub CLI reports minimal structured install state so the backend can:

- track active installs
- validate later rating submissions
- compute public aggregate scores

The CLI rating flow does not upload raw user chats or raw logs.
