import { ConvexError } from "convex/values";
import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import type { ActionCtx } from "../_generated/server";

const rareAuthInternal = (internal as typeof internal & { rareAuth?: Record<string, unknown> })
  .rareAuth as {
  getSessionByTokenInternal: unknown;
};

type TokenAuthResult = {
  user: Doc<"users">;
  userId: Doc<"users">["_id"];
  session: Doc<"rareSessions">;
};

export async function requireApiTokenUser(
  ctx: ActionCtx,
  request: Request,
): Promise<TokenAuthResult> {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  const token = parseBearerToken(header);
  if (!token) throw new ConvexError("Unauthorized");

  const session = (await ctx.runQuery(rareAuthInternal.getSessionByTokenInternal as never, {
    sessionToken: token,
  } as never)) as Doc<"rareSessions"> | null;
  const now = Math.floor(Date.now() / 1000);
  if (!session || session.revokedAt || session.expiresAt < now || !session.userId) {
    throw new ConvexError("Unauthorized");
  }

  const user = await ctx.runQuery(internal.users.getByIdInternal, {
    userId: session.userId,
  });
  if (!user || user.deletedAt || user.deactivatedAt) throw new ConvexError("Unauthorized");

  return { user, userId: user._id, session };
}

export async function getOptionalApiTokenUserId(
  ctx: ActionCtx,
  request: Request,
): Promise<Doc<"users">["_id"] | null> {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  const token = parseBearerToken(header);
  if (!token) return null;

  const session = (await ctx.runQuery(rareAuthInternal.getSessionByTokenInternal as never, {
    sessionToken: token,
  } as never)) as Doc<"rareSessions"> | null;
  const now = Math.floor(Date.now() / 1000);
  if (!session || session.revokedAt || session.expiresAt < now || !session.userId) return null;

  const user = await ctx.runQuery(internal.users.getByIdInternal, {
    userId: session.userId,
  });
  if (!user || user.deletedAt || user.deactivatedAt) return null;

  return user._id;
}

export function parseBearerToken(header: string | null) {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) return null;
  const token = trimmed.slice(7).trim();
  return token || null;
}
