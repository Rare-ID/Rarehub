import { v } from "convex/values";
import { internalMutation, mutation } from "./functions";
import { requireUser } from "./lib/access";
import { assertRareUploadAccess } from "./lib/rareAccess";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireUser(ctx);
    assertRareUploadAccess(user);
    return ctx.storage.generateUploadUrl();
  },
});

export const generateUploadUrlForUserInternal = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user || user.deletedAt || user.deactivatedAt) throw new Error("User not found");
    assertRareUploadAccess(user);
    return ctx.storage.generateUploadUrl();
  },
});
