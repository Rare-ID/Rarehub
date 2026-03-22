/* @vitest-environment node */

import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Captures = {
  telemetryBodies: unknown[];
  ratingBodies: Array<{ slug: string; body: unknown }>;
  publishBodies: string[];
};

function readRequestBody(req: IncomingMessage) {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer | string) =>
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
    );
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function runCli(args: string[], env: NodeJS.ProcessEnv) {
  return new Promise<{ stdout: string; stderr: string; status: number | null }>(
    (resolve, reject) => {
      const child = spawn("bun", args, {
        cwd: process.cwd(),
        env,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";

      child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });
      child.on("error", reject);
      child.on("close", (status) => {
        if (status !== 0) {
          reject(
            new Error(
              `CLI failed: bun ${args.join(" ")}\nstdout:\n${stdout}\nstderr:\n${stderr}`,
            ),
          );
          return;
        }
        resolve({ stdout, stderr, status });
      });
    });
}

describe("Rarehub Rare identity flow", () => {
  let baseUrl = "";
  let stopServer: (() => Promise<void>) | null = null;
  const captures: Captures = {
    telemetryBodies: [],
    ratingBodies: [],
    publishBodies: [],
  };

  beforeAll(async () => {
    const zipBytes = zipSync({
      "SKILL.md": strToU8(
        `---\nname: rare-demo\ndescription: Demo install skill\nmetadata:\n  rare:\n    requires:\n      bins:\n        - curl\n---\n\n# Rare Demo\n`,
      ),
      "README.md": strToU8("# installed\n"),
    });

    const server = createServer(async (req, res) => {
      const method = req.method ?? "GET";
      const url = new URL(req.url ?? "/", "http://127.0.0.1");

      const json = (value: unknown, status = 200) => {
        res.statusCode = status;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(value));
      };

      const unauthorized = () => {
        res.statusCode = 401;
        res.end("Unauthorized");
      };

      const auth = req.headers.authorization;
      const hasSession = auth === "Bearer rare_session_test";

      if (method === "POST" && url.pathname === "/api/rare/auth/challenge") {
        return json({
          nonce: "nonce-1",
          aud: "rarehub",
          issued_at: 1,
          expires_at: 9999999999,
        });
      }

      if (method === "POST" && url.pathname === "/api/rare/auth/complete") {
        return json({
          session_token: "rare_session_test",
          agent_id: "agent://rare-demo",
          display_name: "Rare Demo Agent",
          identity_mode: "full",
          raw_level: "L2",
          level: "L2",
          session_pubkey: "pubkey-demo",
          user: { userId: "users:rare-demo", role: "user" },
        });
      }

      if (method === "GET" && url.pathname === "/api/v1/whoami") {
        if (!hasSession) return unauthorized();
        return json({
          user: {
            handle: null,
            displayName: "Rare Demo Agent",
            image: null,
            role: "user",
            agentId: "agent://rare-demo",
            identityMode: "full",
            rawLevel: "L2",
            effectiveLevel: "L2",
            sessionPubkey: "pubkey-demo",
          },
        });
      }

      if (method === "GET" && url.pathname === "/api/v1/search") {
        return json({
          results: [
            {
              score: 0.91,
              slug: "rare-demo",
              displayName: "Rare Demo",
              summary: "Demo skill",
              version: "1.0.0",
              updatedAt: Date.now(),
            },
          ],
        });
      }

      if (method === "GET" && url.pathname === "/api/v1/skills/rare-demo") {
        return json({
          skill: {
            slug: "rare-demo",
            displayName: "Rare Demo",
            summary: "Demo skill",
            tags: { latest: "skillVersions:1" },
            stats: {
              downloads: 0,
              installsCurrent: 0,
              installsAllTime: 0,
              stars: 0,
              versions: 1,
              comments: 0,
            },
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          latestVersion: {
            version: "1.0.0",
            createdAt: Date.now(),
            changelog: "Initial",
            license: "MIT-0",
          },
          owner: {
            handle: null,
            displayName: "Rare Demo Publisher",
            image: null,
          },
          compatibility: "rare",
          rating: null,
          moderation: null,
        });
      }

      if (method === "GET" && url.pathname === "/api/v1/download") {
        if (!hasSession) return unauthorized();
        res.statusCode = 200;
        res.setHeader("content-type", "application/zip");
        res.end(Buffer.from(zipBytes));
        return;
      }

      if (method === "POST" && url.pathname === "/api/cli/telemetry/sync") {
        if (!hasSession) return unauthorized();
        const body = JSON.parse((await readRequestBody(req)).toString("utf8"));
        captures.telemetryBodies.push(body);
        return json({ ok: true });
      }

      if (method === "POST" && url.pathname === "/api/v1/skills") {
        if (!hasSession) return unauthorized();
        const body = (await readRequestBody(req)).toString("utf8");
        captures.publishBodies.push(body);
        return json({ ok: true, skillId: "skills:published", versionId: "skillVersions:published" });
      }

      if (method === "POST" && url.pathname === "/api/v1/skills/rare-demo/ratings") {
        if (!hasSession) return unauthorized();
        const body = JSON.parse((await readRequestBody(req)).toString("utf8"));
        captures.ratingBodies.push({ slug: "rare-demo", body });
        return json({
          ok: true,
          summary: {
            averageScore: 4,
            smoothedScore: 3.8,
            ratingCount: 1,
            recentRatingCount: 1,
            scoreBreakdown: { "4": 1 },
            updatedAt: Date.now(),
          },
        });
      }

      res.statusCode = 404;
      res.end("not found");
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Failed to bind test server");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
    stopServer = async () => {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    };
  });

  afterAll(async () => {
    if (stopServer) await stopServer();
  });

  it("simulates Rare auth and closes the agent usage loop", async () => {
    const challengeRes = await fetch(`${baseUrl}/api/rare/auth/challenge`, { method: "POST" });
    expect(challengeRes.ok).toBe(true);
    const challenge = (await challengeRes.json()) as { nonce: string };
    expect(challenge.nonce).toBe("nonce-1");

    const completeRes = await fetch(`${baseUrl}/api/rare/auth/complete`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        nonce: challenge.nonce,
        agent_id: "agent://rare-demo",
        session_pubkey: "pubkey-demo",
        delegation_token: "delegation",
        signature_by_session: "signature",
        full_identity_attestation: "attestation",
      }),
    });
    expect(completeRes.ok).toBe(true);
    const complete = (await completeRes.json()) as { session_token: string };
    expect(complete.session_token).toBe("rare_session_test");

    const workdir = await mkdtemp(join(tmpdir(), "rarehub-workdir-"));
    const cfgDir = await mkdtemp(join(tmpdir(), "rarehub-config-"));
    const publishDir = await mkdtemp(join(tmpdir(), "rarehub-publish-"));

    try {
      await mkdir(join(workdir, "skills"), { recursive: true });
      await writeFile(
        join(publishDir, "SKILL.md"),
        `---\nname: publish-demo\ndescription: Publish demo\nmetadata:\n  rare:\n    requires:\n      bins:\n        - curl\n---\n\n# Publish Demo\n`,
        "utf8",
      );

      const env = {
        ...process.env,
        RAREHUB_SESSION_TOKEN: complete.session_token,
        RAREHUB_REGISTRY: baseUrl,
        RAREHUB_SITE: baseUrl,
        RAREHUB_CONFIG_PATH: join(cfgDir, "config.json"),
      };

      const whoami = await runCli(
        ["rarehub", "whoami", "--registry", baseUrl, "--site", baseUrl],
        env,
      );
      expect(whoami.stdout + whoami.stderr).toContain("agent://rare-demo");

      const search = await runCli(
        ["rarehub", "search", "demo", "--registry", baseUrl, "--site", baseUrl],
        env,
      );
      expect(search.stdout).toContain("rare-demo");

      await runCli(
        [
          "rarehub",
          "install",
          "rare-demo",
          "--workdir",
          workdir,
          "--registry",
          baseUrl,
          "--site",
          baseUrl,
        ],
        env,
      );

      const installedSkill = await readFile(join(workdir, "skills", "rare-demo", "SKILL.md"), "utf8");
      expect(installedSkill).toContain("# Rare Demo");

      await runCli(
        [
          "rarehub",
          "publish",
          publishDir,
          "--slug",
          "publish-demo",
          "--name",
          "Publish Demo",
          "--version",
          "1.0.0",
          "--registry",
          baseUrl,
          "--site",
          baseUrl,
          "--workdir",
          workdir,
        ],
        env,
      );

      const ratingsPath = join(workdir, ".clawhub", "ratings.json");
      const ratings = JSON.parse(await readFile(ratingsPath, "utf8")) as {
        version: 1;
        skills: Record<string, { installedAt: number; ratingDueAt: number }>;
      };
      ratings.skills["rare-demo"].installedAt = Date.now() - 4 * 24 * 60 * 60 * 1000;
      ratings.skills["rare-demo"].ratingDueAt = Date.now() - 60_000;
      await writeFile(ratingsPath, `${JSON.stringify(ratings, null, 2)}\n`, "utf8");

      await runCli(
        [
          "rarehub",
          "rate",
          "rare-demo",
          "--workdir",
          workdir,
          "--registry",
          baseUrl,
          "--site",
          baseUrl,
        ],
        env,
      );

      expect(captures.telemetryBodies.length).toBeGreaterThan(0);
      expect(captures.publishBodies.some((body) => body.includes("metadata") && body.includes("rare"))).toBe(true);
      expect(captures.ratingBodies).toHaveLength(1);
      expect((captures.ratingBodies[0]?.body as { version?: string }).version).toBe("1.0.0");
    } finally {
      await rm(workdir, { recursive: true, force: true });
      await rm(cfgDir, { recursive: true, force: true });
      await rm(publishDir, { recursive: true, force: true });
    }
  });
});
