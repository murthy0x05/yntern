import { adminAuth } from "@/server/firebase/admin";
import { HttpError } from "@/server/http";

export async function requireUser(request: Request): Promise<{ uid: string }> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token) throw new HttpError(401, "Log in to continue.");

  // Outside the try: a problem with the service account key is a 500 and not a 401.
  const auth = adminAuth();
  try {
    const { uid } = await auth.verifyIdToken(token);
    return { uid };
  } catch {
    throw new HttpError(401, "Your login is not valid. Log in again.");
  }
}
