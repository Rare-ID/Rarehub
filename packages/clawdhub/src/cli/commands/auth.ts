import { apiRequest } from "../../http.js";
import { ApiRoutes, ApiV1WhoamiResponseSchema } from "../../schema/index.js";
import { requireAuthToken } from "../authToken.js";
import { getRegistry } from "../registry.js";
import type { GlobalOpts } from "../types.js";
import { createSpinner, formatError } from "../ui.js";

export async function cmdLoginFlow(
  _opts: GlobalOpts,
  _options: { token?: string; label?: string; browser?: boolean },
  _inputAllowed: boolean,
) {
  console.log("Rarehub does not manage login locally.");
  console.log("Use the Rare CLI to mint a session for this audience, then pass:");
  console.log("  rarehub --session-token <rare_session_token> whoami");
  console.log("or set:");
  console.log("  export RAREHUB_SESSION_TOKEN=<rare_session_token>");
}

export async function cmdLogin(
  opts: GlobalOpts,
  options?: { token?: string; label?: string; browser?: boolean },
) {
  await cmdLoginFlow(opts, options ?? {}, true);
}

export async function cmdLogout(_opts: GlobalOpts) {
  console.log("Rarehub does not store session tokens locally.");
  console.log("Unset RAREHUB_SESSION_TOKEN or rotate the session in the Rare CLI.");
}

export async function cmdWhoami(opts: GlobalOpts) {
  const token = await requireAuthToken();
  const registry = await getRegistry(opts, { cache: true });

  const spinner = createSpinner("Checking Rare session");
  try {
    const whoami = await apiRequest(
      registry,
      { method: "GET", path: ApiRoutes.whoami, token },
      ApiV1WhoamiResponseSchema,
    );
    const label =
      whoami.user.agentId ??
      whoami.user.handle ??
      whoami.user.displayName ??
      "unknown-agent";
    spinner.succeed(label);
  } catch (error) {
    spinner.fail(formatError(error));
    throw error;
  }
}
