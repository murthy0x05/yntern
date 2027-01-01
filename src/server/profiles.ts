import { FieldValue } from "firebase-admin/firestore";
import { candidateInitials, type CandidateFields } from "@/lib/candidate-fields";
import { adminDb } from "@/server/firebase/admin";

export type Role = "candidate" | "recruiter";

type ProfileCollection = "candidates" | "recruiters";

// The gRPC status of Firestore for create() on a document that exists.
const ALREADY_EXISTS = 6;

async function hasProfile(
  collection: ProfileCollection,
  uid: string,
): Promise<boolean> {
  const found = await adminDb()
    .collection(collection)
    .where("auth_user_id", "==", uid)
    .limit(1)
    .get();
  return !found.empty;
}

export async function getRoles(uid: string): Promise<Role[]> {
  const [isCandidate, isRecruiter] = await Promise.all([
    hasProfile("candidates", uid),
    hasProfile("recruiters", uid),
  ]);
  const roles: Role[] = [];
  if (isCandidate) roles.push("candidate");
  if (isRecruiter) roles.push("recruiter");
  return roles;
}

async function createProfile(
  collection: ProfileCollection,
  uid: string,
  profile: Record<string, unknown>,
): Promise<{ created: boolean }> {
  // Old profiles have a random document id, so the search is necessary.
  if (await hasProfile(collection, uid)) return { created: false };

  try {
    // Firestore lets only one of two requests create the same document.
    await adminDb()
      .collection(collection)
      .doc(uid)
      .create({ ...profile, auth_user_id: uid });
    return { created: true };
  } catch (error) {
    if ((error as { code?: unknown }).code === ALREADY_EXISTS) {
      return { created: false };
    }
    throw error;
  }
}

export function createRecruiter(
  uid: string,
  { name, company }: { name: string; company: string },
): Promise<{ created: boolean }> {
  return createProfile("recruiters", uid, { name, company });
}

export function createCandidate(
  uid: string,
  fields: CandidateFields,
): Promise<{ created: boolean }> {
  return createProfile("candidates", uid, {
    ...fields,
    initials: candidateInitials(fields.name),
    created_at: FieldValue.serverTimestamp(),
  });
}
