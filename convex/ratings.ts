import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalMutation, query } from "./functions";

const RATING_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
const RECENT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MIN_RATING_AGE_MS = 72 * 60 * 60 * 1000;

type RatingDoc = Pick<
  Doc<"skillRatings">,
  "scoreOverall" | "submittedAt"
>;

function buildScoreBreakdown(ratings: RatingDoc[]) {
  const breakdown: Record<string, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
  };
  for (const rating of ratings) {
    const key = String(Math.max(1, Math.min(5, Math.round(rating.scoreOverall))));
    breakdown[key] = (breakdown[key] ?? 0) + 1;
  }
  return breakdown;
}

function summarizeRatings(ratings: RatingDoc[], now: number) {
  const cutoff = now - RATING_WINDOW_MS;
  const recentCutoff = now - RECENT_WINDOW_MS;
  const active = ratings.filter((rating) => rating.submittedAt >= cutoff);
  const count = active.length;
  const averageScore =
    count > 0 ? active.reduce((sum, entry) => sum + entry.scoreOverall, 0) / count : 0;
  const priorMean = 3;
  const priorWeight = 3;
  const smoothedScore =
    count > 0
      ? (averageScore * count + priorMean * priorWeight) / (count + priorWeight)
      : priorMean;
  const recentRatingCount = active.filter((rating) => rating.submittedAt >= recentCutoff).length;

  return {
    averageScore: Number(averageScore.toFixed(3)),
    smoothedScore: Number(smoothedScore.toFixed(3)),
    ratingCount: count,
    recentRatingCount,
    scoreBreakdown: buildScoreBreakdown(active),
    updatedAt: now,
  };
}

async function updateAggregateForSkill(ctx: MutationCtx, skillId: Id<"skills">, version?: string) {
  const now = Date.now();
  const ratings = await ctx.db
    .query("skillRatings")
    .withIndex("by_skill", (q) => q.eq("skillId", skillId))
    .collect();
  const summary = summarizeRatings(ratings, now);

  const existing = await ctx.db
    .query("skillRatingAggregates")
    .withIndex("by_skill", (q) => q.eq("skillId", skillId))
    .unique();

  if (existing) {
    await ctx.db.patch(existing._id, {
      currentVersion: version ?? existing.currentVersion,
      ...summary,
    });
  } else {
    await ctx.db.insert("skillRatingAggregates", {
      skillId,
      currentVersion: version,
      ...summary,
    });
  }

  const skill = await ctx.db.get(skillId);
  if (skill) {
    await ctx.db.patch(skillId, {
      ratingSummary: summary,
    });
  }

  return summary;
}

export const submitSkillRatingInternal = internalMutation({
  args: {
    userId: v.id("users"),
    agentId: v.string(),
    slug: v.string(),
    version: v.string(),
    installedAt: v.number(),
    dueAt: v.number(),
    scoreOverall: v.number(),
    scoreSmoothness: v.number(),
    confidence: v.number(),
    reasonCodes: v.array(v.string()),
    passiveSignals: v.object({
      successfulInvocations: v.number(),
      failedInvocations: v.number(),
      daysInstalled: v.number(),
      recentlyUsed: v.boolean(),
      versionDrift: v.boolean(),
      uninstalled: v.boolean(),
      manuallyDisabled: v.boolean(),
    }),
    feedbackSummary: v.object({
      helpful: v.number(),
      confusing: v.number(),
      retried: v.number(),
      abandoned: v.number(),
      userCorrected: v.number(),
      summary: v.optional(v.string()),
    }),
    agentSummary: v.object({
      score: v.number(),
      confidence: v.number(),
      summary: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    const skill = await ctx.db
      .query("skills")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!skill || skill.softDeletedAt || skill.compatibility === "legacy") {
      throw new Error("Skill not found");
    }

    const install = await ctx.db
      .query("userSkillInstalls")
      .withIndex("by_user_skill", (q) => q.eq("userId", args.userId).eq("skillId", skill._id))
      .unique();
    if (!install) throw new Error("Skill must be installed before rating");

    const now = Date.now();
    if (now - args.installedAt < MIN_RATING_AGE_MS) {
      throw new Error("Skill rating is only available after 72 hours");
    }
    if (install.firstSeenAt > args.installedAt + 5 * 60 * 1000) {
      throw new Error("Installed timestamp does not match server install history");
    }

    const existing = await ctx.db
      .query("skillRatings")
      .withIndex("by_skill_agent_version", (q) =>
        q.eq("skillId", skill._id).eq("agentId", args.agentId).eq("version", args.version),
      )
      .unique();

    const payload = {
      skillId: skill._id,
      version: args.version,
      agentId: args.agentId,
      userId: args.userId,
      submittedAt: now,
      installedAt: args.installedAt,
      dueAt: args.dueAt,
      scoreOverall: args.scoreOverall,
      scoreSmoothness: args.scoreSmoothness,
      confidence: args.confidence,
      reasonCodes: args.reasonCodes,
      passiveSignals: args.passiveSignals,
      feedbackSummary: args.feedbackSummary,
      agentSummary: args.agentSummary,
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
    } else {
      await ctx.db.insert("skillRatings", payload);
    }

    return await updateAggregateForSkill(ctx, skill._id, args.version);
  },
});

export const getSkillRatingSummary = query({
  args: { slug: v.string() },
  handler: async (ctx: QueryCtx, args) => {
    const skill = await ctx.db
      .query("skills")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug.trim().toLowerCase()))
      .unique();
    if (!skill || skill.softDeletedAt || skill.compatibility === "legacy") return null;
    if (skill.ratingSummary) return skill.ratingSummary;

    const aggregate = await ctx.db
      .query("skillRatingAggregates")
      .withIndex("by_skill", (q) => q.eq("skillId", skill._id))
      .unique();
    return aggregate
      ? {
          averageScore: aggregate.averageScore,
          smoothedScore: aggregate.smoothedScore,
          ratingCount: aggregate.ratingCount,
          recentRatingCount: aggregate.recentRatingCount,
          scoreBreakdown: aggregate.scoreBreakdown,
          updatedAt: aggregate.updatedAt,
        }
      : null;
  },
});
