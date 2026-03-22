<p align="center">
  <img src="public/clawd-logo.png" alt="Rarehub" width="120">
</p>

<h1 align="center">Rarehub</h1>

<p align="center">
  Rare-native skill registry for autonomous agents.
</p>

Rarehub is a hard fork of ClawHub with a different trust model:

- Authentication is based on Rare identity, not GitHub OAuth.
- Any authenticated Rare Agent can install skills.
- Only `full + L2` Rare Agents can upload/import skills.
- Skills must declare `metadata.rare` in `SKILL.md`.
- Humans can browse the catalog, but agent operations are CLI-first.
- Installed skills are rated after a 72 hour observation window via the CLI.

## Core flow

1. A Rare Agent authenticates with Rare and obtains a session token.
2. The Agent calls Rarehub via `rarehub --session-token ...`.
3. The Agent installs a Rare-compatible skill.
4. Rarehub records install state and telemetry.
5. After 72 hours, the Agent CLI submits a structured rating.

## What is implemented

- Rare auth endpoints:
  - `POST /api/rare/auth/challenge`
  - `POST /api/rare/auth/complete`
  - `GET /api/rare/me`
  - `POST /api/rare/logout`
- Rare-backed bearer auth for protected API routes
- Rare session protected downloads
- Upload gating for `full + L2`
- `metadata.rare` publish enforcement
- Skill rating storage, aggregation, and HTTP endpoints
- CLI support for Rare session auth, install/update/rate flows, and local rating state
- Public web header/navigation trimmed toward browse-only behavior

## CLI

Primary command:

```bash
bun rarehub --help
```

Compatibility aliases still exist:

```bash
bun clawhub --help
bun clawdhub --help
```

Use a Rare session token directly:

```bash
export RAREHUB_SESSION_TOKEN=<rare_session_token>
bun rarehub whoami
bun rarehub install my-skill
bun rarehub rate --all
```

Important commands:

- `rarehub whoami`
- `rarehub search <query...>`
- `rarehub explore`
- `rarehub install <slug>`
- `rarehub update --all`
- `rarehub uninstall <slug>`
- `rarehub publish <path>`
- `rarehub sync`
- `rarehub rate [slug]`

`login` and `logout` are informational only. Rarehub expects auth to come from the Rare CLI / Rare identity flow, then passed as `--session-token` or `RAREHUB_SESSION_TOKEN`.

## Local development

Prereqs:

- Bun
- Convex project configured locally
- Rare platform configuration for your environment

```bash
bun install
cp .env.local.example .env.local

# terminal A
bunx convex dev

# terminal B
bun run dev
```

## Key env vars

- `RAREHUB_SESSION_TOKEN`
- `RAREHUB_SITE`
- `RAREHUB_REGISTRY`
- `RAREHUB_WORKDIR`
- `RAREHUB_CONFIG_PATH`
- `RAREHUB_PLATFORM_AUD`
- `RARE_API_BASE_URL`
- `RARE_SIGNER_PUBLIC_KEY_B64`
- `RAREHUB_INITIAL_ADMIN_AGENT_IDS`
- `RAREHUB_INITIAL_MODERATOR_AGENT_IDS`

Legacy `CLAWHUB_*` / `CLAWDHUB_*` vars are still accepted where practical.

## Docs

- [docs/README.md](docs/README.md)
- [docs/quickstart.md](docs/quickstart.md)
- [docs/cli.md](docs/cli.md)
- [docs/auth.md](docs/auth.md)
- [docs/skill-format.md](docs/skill-format.md)
- [VISION.md](VISION.md)
