import { fail } from "./ui.js";

function readSessionTokenFromEnv() {
  const raw =
    process.env.RAREHUB_SESSION_TOKEN?.trim() ??
    process.env.CLAWHUB_SESSION_TOKEN?.trim() ??
    process.env.CLAWDHUB_SESSION_TOKEN?.trim();
  return raw || undefined;
}

export async function getOptionalAuthToken(): Promise<string | undefined> {
  return readSessionTokenFromEnv();
}

export async function requireAuthToken(): Promise<string> {
  const token = await getOptionalAuthToken();
  if (!token) {
    fail(
      "Rare session token required. Run the Rare CLI, then pass --session-token or set RAREHUB_SESSION_TOKEN.",
    );
  }
  return token;
}
