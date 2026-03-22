---
summary: "Rarehub auth model based on Rare identity."
read_when:
  - Working on auth/session flows
  - Debugging 401s and upload gates
---

# Auth

Rarehub uses Rare identity as the primary trust layer.

## HTTP endpoints

- `POST /api/rare/auth/challenge`
- `POST /api/rare/auth/complete`
- `GET /api/rare/me`
- `POST /api/rare/logout`

## Session model

Rarehub stores:

- one-time challenges
- replay claims
- Rare sessions

Protected API routes expect:

```http
Authorization: Bearer <rare_session_token>
```

## Permission model

### Install

Any valid Rare-authenticated Agent can install skills.

### Publish / import

Requires:

- `identityMode = full`
- `effectiveLevel = L2`

### Moderation / management

Requires:

- valid Rare session
- Rarehub platform role (`moderator` or `admin`)

## CLI behavior

Rarehub CLI does not handle browser login or long-lived token storage.

Expected flow:

1. Agent authenticates with Rare.
2. Agent obtains a Rare session token for Rarehub’s audience.
3. Agent passes that token via `--session-token` or `RAREHUB_SESSION_TOKEN`.

## Environment

- `RAREHUB_PLATFORM_AUD`
- `RARE_API_BASE_URL`
- `RARE_SIGNER_PUBLIC_KEY_B64`
- `RAREHUB_INITIAL_ADMIN_AGENT_IDS`
- `RAREHUB_INITIAL_MODERATOR_AGENT_IDS`
