import { adminAuth } from "@/server/firebase/admin";
import { HttpError } from "@/server/http";

const MAX_MESSAGE_LENGTH = 300;

// Gives only text that is safe in the log: never the token or a value from it.
function refusalReason(error: unknown, token: string): string {
  if (!(error instanceof Error)) return "unknown error";

  const { code } = error as { code?: unknown };
  // The message of another error can contain decoded text of the token.
  if (typeof code !== "string" || !code.startsWith("auth/")) return error.name;

  // firebase-admin writes the value from the token after " but got ".
  const message = error.message
    .replaceAll(token, "[token]")
    .replace(/\s+/g, " ")
    .split(" but got ")[0]
    .slice(0, MAX_MESSAGE_LENGTH);
  return `${code}: ${message}`;
}

export async function requireUser(request: Request): Promise<{ uid: string }> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token) throw new HttpError(401, "Log in to continue.");

  // Outside the try: a problem with the service account key is a 500 and not a 401.
  const auth = adminAuth();
  try {
    const { uid } = await auth.verifyIdToken(token);
    return { uid };
  } catch (error) {
    // An expired token is normal and needs no entry.
    if ((error as { code?: unknown } | null)?.code !== "auth/id-token-expired") {
      console.error("ID token refused:", refusalReason(error, token));
    }
    throw new HttpError(401, "Your login is not valid. Log in again.");
  }
}
