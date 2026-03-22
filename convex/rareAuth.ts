import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, internalQuery } from "./functions";

function normalizeRole(agentId: string, existingRole?: Doc<"users">["role"]) {
  if (existingRole) return existingRole;

  const admins = new Set(
    (process.env.RAREHUB_INITIAL_ADMIN_AGENT_IDS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
  if (admins.has(agentId)) return "admin" as const;

  const moderators = new Set(
    (process.env.RAREHUB_INITIAL_MODERATOR_AGENT_IDS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
  if (moderators.has(agentId)) return "moderator" as const;

  return "user" as const;
}

export const getChallengeByNonceInternal = internalQuery({
  args: { nonce: v.string() },
  handler: async (ctx, args) =>
    ctx.db
      .query("rareChallenges")
      .withIndex("by_nonce", (q) => q.eq("nonce", args.nonce))
      .unique(),
});

export const storeChallengeInternal = internalMutation({
  args: {
    nonce: v.string(),
    aud: v.string(),
    issuedAt: v.number(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("rareChallenges", {
      ...args,
      consumedAt: undefined,
    });
  },
});

export const consumeChallengeInternal = internalMutation({
  args: { nonce: v.string(), consumedAt: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rareChallenges")
      .withIndex("by_nonce", (q) => q.eq("nonce", args.nonce))
      .unique();
    if (!existing || existing.consumedAt || existing.expiresAt < args.consumedAt) return null;

    await ctx.db.patch(existing._id, { consumedAt: args.consumedAt });
    return {
      nonce: existing.nonce,
      aud: existing.aud,
      issuedAt: existing.issuedAt,
      expiresAt: existing.expiresAt,
    };
  },
});

export const claimReplayInternal = internalMutation({
  args: { key: v.string(), expiresAt: v.number(), createdAt: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rareReplayClaims")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    if (existing && existing.expiresAt >= args.createdAt) return false;
    if (existing) {
      await ctx.db.patch(existing._id, {
        expiresAt: args.expiresAt,
        createdAt: args.createdAt,
      });
      return true;
    }
    await ctx.db.insert("rareReplayClaims", args);
    return true;
  },
});

export const saveSessionInternal = internalMutation({
  args: {
    sessionToken: v.string(),
    agentId: v.string(),
    sessionPubkey: v.string(),
    identityMode: v.union(v.literal("public"), v.literal("full")),
    rawLevel: v.union(v.literal("L0"), v.literal("L1"), v.literal("L2")),
    effectiveLevel: v.union(v.literal("L0"), v.literal("L1"), v.literal("L2")),
    displayName: v.string(),
    aud: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rareSessions")
      .withIndex("by_session", (q) => q.eq("sessionToken", args.sessionToken))
      .unique();
    const patch = { ...args, revokedAt: undefined };
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return await ctx.db.insert("rareSessions", patch);
  },
});

export const attachUserToSessionInternal = internalMutation({
  args: { sessionToken: v.string(), userId: v.id("users") },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rareSessions")
      .withIndex("by_session", (q) => q.eq("sessionToken", args.sessionToken))
      .unique();
    if (!existing) return null;
    await ctx.db.patch(existing._id, { userId: args.userId });
    return existing._id;
  },
});

export const revokeSessionInternal = internalMutation({
  args: { sessionToken: v.string(), revokedAt: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rareSessions")
      .withIndex("by_session", (q) => q.eq("sessionToken", args.sessionToken))
      .unique();
    if (!existing) return null;
    await ctx.db.patch(existing._id, { revokedAt: args.revokedAt });
    return existing._id;
  },
});

export const getSessionByTokenInternal = internalQuery({
  args: { sessionToken: v.string() },
  handler: async (ctx, args) =>
    ctx.db
      .query("rareSessions")
      .withIndex("by_session", (q) => q.eq("sessionToken", args.sessionToken))
      .unique(),
});

export const getUserByAgentIdInternal = internalQuery({
  args: { agentId: v.string() },
  handler: async (ctx, args) =>
    ctx.db
      .query("users")
      .withIndex("by_agent_id", (q) => q.eq("agentId", args.agentId))
      .unique(),
});

async function upsertRareUser(
  ctx: MutationCtx,
  args: {
    agentId: string;
    displayName: string;
    identityMode: "public" | "full";
    rawLevel: "L0" | "L1" | "L2";
    effectiveLevel: "L0" | "L1" | "L2";
    sessionPubkey: string;
    lastRareAuthAt: number;
  },
): Promise<Id<"users">> {
  const existing = await ctx.db
    .query("users")
    .withIndex("by_agent_id", (q) => q.eq("agentId", args.agentId))
    .unique();

  const role = normalizeRole(args.agentId, existing?.role);
  if (existing) {
    await ctx.db.patch(existing._id, {
      displayName: args.displayName,
      name: args.displayName,
      agentId: args.agentId,
      identityMode: args.identityMode,
      rawLevel: args.rawLevel,
      effectiveLevel: args.effectiveLevel,
      sessionPubkey: args.sessionPubkey,
      lastRareAuthAt: args.lastRareAuthAt,
      role,
      updatedAt: Date.now(),
    });
    return existing._id;
  }

  return await ctx.db.insert("users", {
    agentId: args.agentId,
    handle: undefined,
    displayName: args.displayName,
    name: args.displayName,
    role,
    identityMode: args.identityMode,
    rawLevel: args.rawLevel,
    effectiveLevel: args.effectiveLevel,
    sessionPubkey: args.sessionPubkey,
    lastRareAuthAt: args.lastRareAuthAt,
    createdAt: args.lastRareAuthAt,
    updatedAt: args.lastRareAuthAt,
  });
}

export const upsertRareUserInternal = internalMutation({
  args: {
    agentId: v.string(),
    displayName: v.string(),
    identityMode: v.union(v.literal("public"), v.literal("full")),
    rawLevel: v.union(v.literal("L0"), v.literal("L1"), v.literal("L2")),
    effectiveLevel: v.union(v.literal("L0"), v.literal("L1"), v.literal("L2")),
    sessionPubkey: v.string(),
    lastRareAuthAt: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await upsertRareUser(ctx, args);
    return ctx.db.get(userId);
  },
});
