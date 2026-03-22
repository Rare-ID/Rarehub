import { ApiRoutes } from "clawhub-schema";
import type { ActionCtx } from "./_generated/server";
import { httpAction } from "./functions";
import { requireApiTokenUser } from "./lib/apiTokenAuth";
import { buildRarePlatformKit } from "./lib/rarePlatform";
import { internal } from "./_generated/api";

const rareAuthInternal = (internal as typeof internal & { rareAuth?: Record<string, unknown> })
  .rareAuth as {
  upsertRareUserInternal: unknown;
  attachUserToSessionInternal: unknown;
  revokeSessionInternal: unknown;
};

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function text(value: string, status: number) {
  return new Response(value, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

async function parseJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function rareAuthChallengeHandler(ctx: ActionCtx, _request: Request) {
  const kit = buildRarePlatformKit(ctx);
  const challenge = await kit.issueChallenge();
  return json(challenge);
}

export async function rareAuthCompleteHandler(ctx: ActionCtx, request: Request) {
  const body = await parseJson(request);
  if (!body) return text("Invalid JSON", 400);

  try {
    const kit = buildRarePlatformKit(ctx);
    const result = await kit.completeAuth({
      nonce: String(body.nonce ?? ""),
      agentId: String(body.agent_id ?? body.agentId ?? ""),
      sessionPubkey: String(body.session_pubkey ?? body.sessionPubkey ?? ""),
      delegationToken: String(body.delegation_token ?? body.delegationToken ?? ""),
      signatureBySession: String(body.signature_by_session ?? body.signatureBySession ?? ""),
      publicIdentityAttestation:
        typeof body.public_identity_attestation === "string"
          ? body.public_identity_attestation
          : typeof body.publicIdentityAttestation === "string"
            ? body.publicIdentityAttestation
            : undefined,
      fullIdentityAttestation:
        typeof body.full_identity_attestation === "string"
          ? body.full_identity_attestation
          : typeof body.fullIdentityAttestation === "string"
            ? body.fullIdentityAttestation
            : undefined,
    });

    const user = (await ctx.runMutation(rareAuthInternal.upsertRareUserInternal as never, {
      agentId: result.agent_id,
      displayName: result.display_name,
      identityMode: result.identity_mode,
      rawLevel: result.raw_level,
      effectiveLevel: result.level,
      sessionPubkey: result.session_pubkey,
      lastRareAuthAt: Math.floor(Date.now() / 1000),
    } as never)) as { _id: string; role?: "admin" | "moderator" | "user" } | null;

    if (user?._id) {
      await ctx.runMutation(rareAuthInternal.attachUserToSessionInternal as never, {
        sessionToken: result.session_token,
        userId: user._id,
      } as never);
    }

    return json({
      ...result,
      user: user
        ? {
            userId: user._id,
            role: user.role ?? "user",
          }
        : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Rare auth failed";
    return text(message, 400);
  }
}

export async function rareMeHandler(ctx: ActionCtx, request: Request) {
  try {
    const { user, session } = await requireApiTokenUser(ctx, request);
    return json({
      user: {
        userId: user._id,
        handle: user.handle ?? null,
        displayName: user.displayName ?? null,
        image: user.image ?? null,
        role: user.role ?? "user",
        agentId: user.agentId ?? session.agentId,
        identityMode: user.identityMode ?? session.identityMode,
        rawLevel: user.rawLevel ?? session.rawLevel,
        effectiveLevel: user.effectiveLevel ?? session.effectiveLevel,
        sessionPubkey: user.sessionPubkey ?? session.sessionPubkey,
      },
    });
  } catch {
    return text("Unauthorized", 401);
  }
}

export async function rareLogoutHandler(ctx: ActionCtx, request: Request) {
  try {
    const auth = await requireApiTokenUser(ctx, request);
    const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
    const token = header?.trim().slice(7).trim();
    if (!token) return text("Unauthorized", 401);
    await ctx.runMutation(rareAuthInternal.revokeSessionInternal as never, {
      sessionToken: token,
      revokedAt: Math.floor(Date.now() / 1000),
    } as never);
    return json({ ok: true, userId: auth.userId });
  } catch {
    return text("Unauthorized", 401);
  }
}

export const rareAuthChallengeHttp = httpAction(rareAuthChallengeHandler);
export const rareAuthCompleteHttp = httpAction(rareAuthCompleteHandler);
export const rareMeHttp = httpAction(rareMeHandler);
export const rareLogoutHttp = httpAction(rareLogoutHandler);

export const rareHttpRoutes = [
  { path: ApiRoutes.rareAuthChallenge, method: "POST" as const, handler: rareAuthChallengeHttp },
  { path: ApiRoutes.rareAuthComplete, method: "POST" as const, handler: rareAuthCompleteHttp },
  { path: ApiRoutes.rareMe, method: "GET" as const, handler: rareMeHttp },
  { path: ApiRoutes.rareLogout, method: "POST" as const, handler: rareLogoutHttp },
];
