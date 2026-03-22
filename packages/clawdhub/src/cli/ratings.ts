import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { apiRequest } from "../http.js";
import { ApiRoutes, LegacyApiRoutes } from "../schema/index.js";
import { readLockfile } from "../skills.js";
import type { GlobalOpts } from "./types.js";

const DOT_DIR = ".clawhub";
const LEGACY_DOT_DIR = ".clawdhub";
const RATING_DELAY_MS = 72 * 60 * 60 * 1000;

type FeedbackSummary = {
  helpful: number;
  confusing: number;
  retried: number;
  abandoned: number;
  userCorrected: number;
  summary?: string;
};

type AgentSummary = {
  score?: number;
  confidence?: number;
  reasonCodes?: string[];
  summary?: string;
};

export type SkillRatingState = {
  installedAt: number;
  installedVersion: string;
  lastUsedAt?: number;
  successfulInvocations: number;
  failedInvocations: number;
  manualDisableAt?: number;
  uninstallAt?: number;
  ratingDueAt: number;
  ratingSubmittedAt?: number;
  feedbackSummary?: FeedbackSummary;
  agentSummary?: AgentSummary;
};

type RatingRegistry = {
  version: 1;
  skills: Record<string, SkillRatingState>;
};

function getRatingRegistryPath(workdir: string) {
  return join(workdir, DOT_DIR, "ratings.json");
}

export async function readRatingRegistry(workdir: string): Promise<RatingRegistry> {
  const paths = [
    join(workdir, DOT_DIR, "ratings.json"),
    join(workdir, LEGACY_DOT_DIR, "ratings.json"),
  ];
  for (const path of paths) {
    try {
      const raw = await readFile(path, "utf8");
      const parsed = JSON.parse(raw) as Partial<RatingRegistry>;
      if (parsed.version === 1 && parsed.skills && typeof parsed.skills === "object") {
        return { version: 1, skills: parsed.skills as Record<string, SkillRatingState> };
      }
    } catch {
      // ignore
    }
  }
  return { version: 1, skills: {} };
}

export async function writeRatingRegistry(workdir: string, registry: RatingRegistry) {
  const path = getRatingRegistryPath(workdir);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
}

export async function markInstalledSkillRatingState(
  opts: GlobalOpts,
  slug: string,
  version: string,
  installedAt = Date.now(),
) {
  const registry = await readRatingRegistry(opts.workdir);
  const existing = registry.skills[slug];
  registry.skills[slug] = {
    installedAt,
    installedVersion: version,
    lastUsedAt: Date.now(),
    successfulInvocations: existing?.successfulInvocations ?? 0,
    failedInvocations: existing?.failedInvocations ?? 0,
    manualDisableAt: undefined,
    uninstallAt: undefined,
    ratingDueAt: installedAt + RATING_DELAY_MS,
    ratingSubmittedAt: undefined,
    feedbackSummary: existing?.feedbackSummary,
    agentSummary: existing?.agentSummary,
  };
  await writeRatingRegistry(opts.workdir, registry);
}

export async function markUninstalledSkillRatingState(opts: GlobalOpts, slug: string) {
  const registry = await readRatingRegistry(opts.workdir);
  const existing = registry.skills[slug];
  if (!existing) return;
  registry.skills[slug] = {
    ...existing,
    uninstallAt: Date.now(),
    lastUsedAt: Date.now(),
  };
  await writeRatingRegistry(opts.workdir, registry);
}

function clampScore(value: number) {
  return Math.max(1, Math.min(5, Math.round(value)));
}

function buildAutoRating(state: SkillRatingState, now: number) {
  const totalInvocations = state.successfulInvocations + state.failedInvocations;
  const successRate = totalInvocations > 0 ? state.successfulInvocations / totalInvocations : 0.75;
  const daysInstalled = Math.max(3, Math.floor((now - state.installedAt) / 86_400_000));
  const recentlyUsed = Boolean(state.lastUsedAt && now - state.lastUsedAt < 14 * 86_400_000);
  const versionDrift = false;
  let smoothness = 1 + successRate * 4;
  let overall = smoothness;

  const reasonCodes = ["auto.passive-signals"];
  if (state.uninstallAt) {
    overall -= 1;
    reasonCodes.push("passive.uninstalled");
  }
  if (state.manualDisableAt) {
    overall -= 1;
    reasonCodes.push("passive.disabled");
  }
  if (!recentlyUsed) {
    overall -= 0.5;
    reasonCodes.push("passive.idle");
  }
  if (totalInvocations === 0) {
    reasonCodes.push("passive.low-signal");
  }

  smoothness = clampScore(smoothness);
  overall = clampScore(overall);
  const confidence = Math.max(0.35, Math.min(0.95, 0.35 + totalInvocations * 0.05));

  return {
    scoreOverall: overall,
    scoreSmoothness: smoothness,
    confidence,
    reasonCodes,
    passiveSignals: {
      successfulInvocations: state.successfulInvocations,
      failedInvocations: state.failedInvocations,
      daysInstalled,
      recentlyUsed,
      versionDrift,
      uninstalled: Boolean(state.uninstallAt),
      manuallyDisabled: Boolean(state.manualDisableAt),
    },
    feedbackSummary: {
      helpful: state.feedbackSummary?.helpful ?? 0,
      confusing: state.feedbackSummary?.confusing ?? 0,
      retried: state.feedbackSummary?.retried ?? 0,
      abandoned: state.feedbackSummary?.abandoned ?? 0,
      userCorrected: state.feedbackSummary?.userCorrected ?? 0,
      summary: state.feedbackSummary?.summary,
    },
    agentSummary: {
      score: state.agentSummary?.score ?? overall,
      confidence: state.agentSummary?.confidence ?? confidence,
      summary:
        state.agentSummary?.summary ??
        `Auto-rated after ${daysInstalled} day(s) using passive reliability and retention signals.`,
    },
  };
}

export async function submitDueSkillRatings(params: {
  opts: GlobalOpts;
  registry: string;
  token: string;
  slug?: string;
  force?: boolean;
}) {
  const now = Date.now();
  const ratingRegistry = await readRatingRegistry(params.opts.workdir);
  const entries = Object.entries(ratingRegistry.skills).filter(([slug, state]) => {
    if (params.slug && slug !== params.slug) return false;
    if (state.ratingSubmittedAt) return false;
    return params.force || state.ratingDueAt <= now;
  });

  const submitted: string[] = [];
  for (const [slug, state] of entries) {
    const payload = buildAutoRating(state, now);
    await apiRequest(params.registry, {
      method: "POST",
      path: `${ApiRoutes.skills}/${encodeURIComponent(slug)}/ratings`,
      token: params.token,
      body: {
        version: state.installedVersion,
        installedAt: state.installedAt,
        dueAt: state.ratingDueAt,
        ...payload,
      },
    });
    ratingRegistry.skills[slug] = {
      ...state,
      ratingSubmittedAt: now,
    };
    submitted.push(slug);
  }

  if (submitted.length > 0) {
    await writeRatingRegistry(params.opts.workdir, ratingRegistry);
  }
  return submitted;
}

function getRootLabel(root: string) {
  const normalized = root.replaceAll("\\", "/");
  const parts = normalized.split("/").filter(Boolean);
  return parts.at(-1) ?? root;
}

function rootIdForPath(root: string) {
  return createHash("sha256").update(root).digest("hex");
}

export async function syncInstalledSkillTelemetry(params: {
  opts: GlobalOpts;
  registry: string;
  token: string;
}) {
  const lock = await readLockfile(params.opts.workdir);
  const roots = [
    {
      rootId: rootIdForPath(params.opts.dir),
      label: getRootLabel(params.opts.dir),
      skills: Object.entries(lock.skills).map(([slug, entry]) => ({
        slug,
        version: entry.version ?? null,
      })),
    },
  ];

  await apiRequest(params.registry, {
    method: "POST",
    path: LegacyApiRoutes.cliTelemetrySync,
    token: params.token,
    body: { roots },
  });
}
