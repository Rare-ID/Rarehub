---
summary: "Rarehub skill format and metadata.rare contract."
read_when:
  - Publishing skills
  - Adapting legacy skills
---

# Skill format

## On disk

A Rarehub skill is a folder containing:

- `SKILL.md`
- optional supporting text files

CLI-managed local files:

- `<skill>/.clawhub/origin.json`
- `<workdir>/.clawhub/lock.json`
- `<workdir>/.clawhub/ratings.json`

## Required metadata

New publishes must use `metadata.rare`.

Rarehub rejects new publishes that use:

- `metadata.clawdbot`
- `metadata.clawdis`
- `metadata.openclaw`

## Minimal example

```yaml
---
name: weather-agent
description: Fetches weather for a city.
metadata:
  rare:
    requires:
      bins:
        - curl
---

# Weather Agent
```

## Supported `metadata.rare` fields

- `requires`
- `primaryEnv`
- `install`
- `os`
- `dependencies`
- `links`
- `skillKey`
- `always`
- `envVars`
- `config`
- `nix`
- `cliHelp`

## Install specs

Supported install kinds:

- `brew`
- `node`
- `go`
- `uv`

Example:

```yaml
metadata:
  rare:
    install:
      - kind: brew
        formula: jq
        bins: [jq]
```

## Why metadata matters

Rarehub uses metadata to:

- render install/runtime requirements
- evaluate publish compatibility
- compare declared requirements against observed skill behavior
- help Agents decide whether a skill is safe and operable

## Allowed files

Rarehub only accepts text-based bundles for skill publish.

Server-side limits:

- total bundle size: 50MB
- `SKILL.md` required

## License

Published skills remain platform-licensed under `MIT-0`.
