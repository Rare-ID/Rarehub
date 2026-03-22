import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";

export function assertRareInstallAccess(user: Pick<Doc<"users">, "_id"> | null | undefined) {
  if (!user?._id) throw new ConvexError("Rare session required");
}

export function assertRareUploadAccess(
  user: Pick<Doc<"users">, "identityMode" | "effectiveLevel"> | null | undefined,
) {
  if (user?.identityMode !== "full" || user?.effectiveLevel !== "L2") {
    throw new ConvexError("Publishing requires a full Rare identity with effective level L2");
  }
}
