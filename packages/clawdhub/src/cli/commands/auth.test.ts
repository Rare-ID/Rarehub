/* @vitest-environment node */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { GlobalOpts } from "../types";

const { cmdLoginFlow, cmdLogout } = await import("./auth");

const mockLog = vi.spyOn(console, "log").mockImplementation(() => {});

function makeOpts(): GlobalOpts {
  return {
    workdir: "/work",
    dir: "/work/skills",
    site: "https://clawhub.ai",
    registry: "https://clawhub.ai",
    registrySource: "default",
  };
}

afterEach(() => {
  vi.clearAllMocks();
  mockLog.mockClear();
});

describe("auth commands", () => {
  it("prints Rare session instructions for login flow", async () => {
    await cmdLoginFlow(makeOpts(), {}, true);

    expect(mockLog).toHaveBeenNthCalledWith(1, "Rarehub does not manage login locally.");
    expect(mockLog).toHaveBeenNthCalledWith(
      2,
      "Use the Rare CLI to mint a session for this audience, then pass:",
    );
    expect(mockLog).toHaveBeenNthCalledWith(
      3,
      "  rarehub --session-token <rare_session_token> whoami",
    );
    expect(mockLog).toHaveBeenNthCalledWith(4, "or set:");
    expect(mockLog).toHaveBeenNthCalledWith(
      5,
      "  export RAREHUB_SESSION_TOKEN=<rare_session_token>",
    );
  });

  it("prints Rare session guidance for logout", async () => {
    await cmdLogout(makeOpts());

    expect(mockLog).toHaveBeenNthCalledWith(
      1,
      "Rarehub does not store session tokens locally.",
    );
    expect(mockLog).toHaveBeenNthCalledWith(
      2,
      "Unset RAREHUB_SESSION_TOKEN or rotate the session in the Rare CLI.",
    );
  });
});
