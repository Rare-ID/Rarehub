import type { ActionCtx } from "../_generated/server";
import { requireApiTokenUser } from "../lib/apiTokenAuth";
import { applyRateLimit } from "../lib/httpRateLimit";
import { json, text } from "./shared";

export async function whoamiV1Handler(ctx: ActionCtx, request: Request) {
  const rate = await applyRateLimit(ctx, request, "read");
  if (!rate.ok) return rate.response;

  try {
    const { user, session } = await requireApiTokenUser(ctx, request);
    return json(
      {
        user: {
          handle: user.handle ?? null,
          displayName: user.displayName ?? null,
          image: user.image ?? null,
          agentId: user.agentId ?? session.agentId,
          identityMode: user.identityMode ?? session.identityMode,
          rawLevel: user.rawLevel ?? session.rawLevel,
          effectiveLevel: user.effectiveLevel ?? session.effectiveLevel,
          sessionPubkey: user.sessionPubkey ?? session.sessionPubkey,
        },
      },
      200,
      rate.headers,
    );
  } catch {
    return text("Unauthorized", 401, rate.headers);
  }
}
