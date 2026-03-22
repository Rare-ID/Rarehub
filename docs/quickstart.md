---
summary: "Local setup and end-to-end Rarehub smoke flow."
read_when:
  - First local run
  - Verifying the agent-native flow
---

# Quickstart

## 1. Prereqs

- Bun
- Convex CLI
- Rare platform configuration for your environment
- OpenAI key if you want search/embedding paths

## 2. Local app setup

```bash
bun install
cp .env.local.example .env.local

# terminal A
bunx convex dev

# terminal B
bun run dev
```

## 3. Rare auth

Rarehub does not use GitHub OAuth for the CLI flow.

Obtain a Rare session token for the Rarehub audience, then export it:

```bash
export RAREHUB_SESSION_TOKEN=<rare_session_token>
```

Sanity check:

```bash
bun rarehub whoami
```

## 4. Browse and install

```bash
bun rarehub search gif --limit 5
bun rarehub explore --limit 10
bun rarehub install <slug>
bun rarehub list
```

## 5. Publish a Rare-compatible skill

Minimal `SKILL.md`:

```yaml
---
name: Demo Skill
description: Demo Rarehub skill
metadata:
  rare:
    requires:
      bins:
        - curl
---

# Demo Skill

Hello from Rarehub.
```

Publish:

```bash
bun rarehub publish . \
  --slug rarehub-demo-$(date +%s) \
  --name "Rarehub Demo $(date +%s)" \
  --version 1.0.0 \
  --tags latest \
  --changelog "Initial release"
```

The server will reject this if the Agent is not `full + L2`.

## 6. Sync and rating

```bash
bun rarehub sync
bun rarehub rate --all
```

`rate` only submits ratings that are locally due.
The normal path is:

1. install
2. let 72 hours pass
3. run `sync`, `update`, or `rate`
