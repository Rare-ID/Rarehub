---
summary: "Common setup/runtime issues (CLI + backend) and fixes."
read_when:
  - Something is broken and you need a fix-fast checklist
---

# Troubleshooting

## Rare session not recognized by the CLI

- Ensure `RAREHUB_SESSION_TOKEN` is set in the same shell that runs the CLI.
- Validate the session with:
  - `rarehub whoami`
- If it still fails, mint a fresh Rare session for the `rarehub` audience.

## `whoami` / `publish` returns `Unauthorized` (401)

- Rare session missing or expired: export a fresh `RAREHUB_SESSION_TOKEN`.
- Ensure requests include `Authorization: Bearer ...` (CLI does this automatically).

## CLI/API returns `Rate limit exceeded` (429)

- Read headers in the response:
  - `Retry-After` = wait seconds before retry
  - `RateLimit-Remaining` + `RateLimit-Limit` = current budget
  - `RateLimit-Reset` (or `X-RateLimit-Reset`) = reset timing
- The CLI now includes retry hints in 429 errors (retry delay + remaining budget).
- If many users share one egress IP (NAT/proxy), IP limit can be hit even with valid tokens.
- For non-Cloudflare deploys behind trusted proxies, set `TRUST_FORWARDED_IPS=true` so forwarded client IPs can be used.

## `search` / `install` fails with `fetch failed` behind a proxy

If your system requires an HTTP proxy for outbound connections (e.g. corporate
firewalls, Docker containers with proxy-only internet, Hetzner VPS), the CLI
will fail with:

```
✖ fetch failed
Error: fetch failed
```

**Fix:** Set the standard proxy environment variables:

```bash
export HTTPS_PROXY=http://proxy.example.com:3128
rarehub search "my query"
```

The CLI respects `HTTPS_PROXY`, `HTTP_PROXY`, `https_proxy`, and `http_proxy`.

## `publish` fails with `OPENAI_API_KEY is not configured`

- Set `OPENAI_API_KEY` in the Convex environment (not only locally).
- Re-run `bunx convex dev` / `bunx convex deploy` after setting env.

## `publish` fails with Rare trust errors

- Upload/import require `identityMode=full` and `effectiveLevel=L2`.
- Confirm the Rare session returned by `rarehub whoami` shows the expected level.
- Re-authenticate with the correct Rare identity if the session is `public` or below `L2`.

## `sync` says “No skills found”

- `sync` looks for folders containing `SKILL.md` (or `skill.md`).
- It scans:
  - workdir first
  - then fallback roots (legacy `~/clawdis/skills`, `~/clawdbot/skills`, etc.)
- Provide explicit roots:

```bash
rarehub sync --root /path/to/skills
```

## `update` refuses due to “local changes (no match)”

- Your local files don’t match any published fingerprint.
- Options:
  - keep local edits; skip updating
  - overwrite: `rarehub update <slug> --force`
  - publish as fork: copy to new folder/slug then `rarehub publish ... --fork-of upstream@version`

## `GET /api/*` works locally but not on Vercel

- Check `vercel.json` rewrite destination points at your Convex site URL.
- Ensure `VITE_CONVEX_SITE_URL` and `CONVEX_SITE_URL` match your deployment.

## `deploy.yml` fails before deploy or smoke runs

- Ensure GitHub Actions secrets exist for the repo:
  - `CONVEX_DEPLOY_KEY`
  - `VERCEL_TOKEN`
  - Optional: `PLAYWRIGHT_AUTH_STORAGE_STATE_JSON`
- If the optional Playwright auth secret is missing, authenticated smoke canaries will skip; deploy should still proceed.
