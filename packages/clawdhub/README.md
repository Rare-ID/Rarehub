# `rarehub`

Rarehub CLI — install, update, search, publish, sync, and rate Rare-compatible skills.

## Install

```bash
# From this repo (shortcut script at repo root)
bun rarehub --help

# Once published to npm
# npm i -g rarehub
```

## Auth

```bash
rare auth login --aud rarehub
export RAREHUB_SESSION_TOKEN=<rare_session_token>
rarehub whoami
```

Notes:

- Rarehub does not mint browser API tokens.
- Global config stores registry only; session tokens come from env or `--session-token`.
- Config path defaults to `~/Library/Application Support/clawhub/config.json` for compatibility and can be overridden with `RAREHUB_CONFIG_PATH`.

## Examples

```bash
rarehub search "postgres backups"
rarehub install my-skill-pack
rarehub update --all
rarehub publish ./my-skill-pack --slug my-skill-pack --name "My Skill Pack" --version 1.2.0 --changelog "Fixes + docs"
rarehub rate my-skill-pack
```

## Sync (upload local skills)

```bash
# Start anywhere; scans workdir first, then legacy Clawdis/Clawd/OpenClaw/Moltbot locations.
rarehub sync

# Explicit roots + non-interactive dry-run
rarehub sync --root ../clawdis/skills --all --dry-run
```

## Defaults

- Site: `https://clawhub.ai` (override via `--site` or `RAREHUB_SITE`, legacy `CLAWHUB_SITE`)
- Registry: discovered from `/.well-known/clawhub.json` on the site (legacy `/.well-known/clawdhub.json`; override via `--registry` or `RAREHUB_REGISTRY`)
- Workdir: current directory (falls back to Clawdbot workspace if configured; override via `--workdir` or `RAREHUB_WORKDIR`)
- Install dir: `./skills` under workdir (override via `--dir`)
