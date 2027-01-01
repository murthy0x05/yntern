import { adminDb } from "@/server/firebase/admin";

export async function listApplications(): Promise<Record<string, unknown>[]> {
  const { docs } = await adminDb()
    .collection("applications")
    .orderBy("created_at", "desc")
    .get();
  // The document id is last, because a document can also have a field `id`.
  return docs.map((doc) => ({ ...doc.data(), id: doc.id }));
}
