import { RareApiClient } from "@rare-id/platform-kit-client";
import { createRarePlatformKit } from "@rare-id/platform-kit-web";
import { internal } from "../_generated/api";
import type { ActionCtx } from "../_generated/server";

const rareAuthInternal = (internal as typeof internal & { rareAuth?: Record<string, unknown> })
  .rareAuth as {
  storeChallengeInternal: unknown;
  consumeChallengeInternal: unknown;
  claimReplayInternal: unknown;
  saveSessionInternal: unknown;
  getSessionByTokenInternal: unknown;
};

export function getRareBaseUrl() {
  return (process.env.RARE_API_BASE_URL ?? "https://api.rareid.cc").trim();
}

export function getRarePlatformAudience() {
  return (process.env.RAREHUB_PLATFORM_AUD ?? "rarehub").trim();
}

export function buildRarePlatformKit(ctx: ActionCtx) {
  const rare = new RareApiClient({
    rareBaseUrl: getRareBaseUrl(),
  });

  return createRarePlatformKit({
    aud: getRarePlatformAudience(),
    rareApiClient: rare,
    rareSignerPublicKeyB64: process.env.RARE_SIGNER_PUBLIC_KEY_B64?.trim() || undefined,
    challengeStore: {
      async set(challenge) {
        await ctx.runMutation(rareAuthInternal.storeChallengeInternal as never, challenge as never);
      },
      async consume(nonce) {
        return await ctx.runMutation(rareAuthInternal.consumeChallengeInternal as never, {
          nonce,
          consumedAt: Math.floor(Date.now() / 1000),
        } as never);
      },
    },
    replayStore: {
      async claim(key, expiresAt) {
        return await ctx.runMutation(rareAuthInternal.claimReplayInternal as never, {
          key,
          expiresAt,
          createdAt: Math.floor(Date.now() / 1000),
        } as never);
      },
    },
    sessionStore: {
      async save(session) {
        await ctx.runMutation(rareAuthInternal.saveSessionInternal as never, {
          sessionToken: session.sessionToken,
          agentId: session.agentId,
          sessionPubkey: session.sessionPubkey,
          identityMode: session.identityMode,
          rawLevel: session.rawLevel,
          effectiveLevel: session.effectiveLevel,
          displayName: session.displayName,
          aud: session.aud,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
        } as never);
      },
      async get(sessionToken) {
        const session = (await ctx.runQuery(
          rareAuthInternal.getSessionByTokenInternal as never,
          {
            sessionToken,
          } as never,
        )) as
          | {
              sessionToken: string;
              agentId: string;
              sessionPubkey: string;
              identityMode: "public" | "full";
              rawLevel: "L0" | "L1" | "L2";
              effectiveLevel: "L0" | "L1" | "L2";
              displayName: string;
              aud: string;
              createdAt: number;
              expiresAt: number;
              revokedAt?: number;
            }
          | null;
        if (!session || session.revokedAt) return null;
        return {
          sessionToken: session.sessionToken,
          agentId: session.agentId,
          sessionPubkey: session.sessionPubkey,
          identityMode: session.identityMode,
          rawLevel: session.rawLevel,
          effectiveLevel: session.effectiveLevel,
          displayName: session.displayName,
          aud: session.aud,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
        };
      },
    },
  });
}
