import { adminDb } from "@/server/firebase/admin";

export async function listJobs(): Promise<Record<string, unknown>[]> {
  const { docs } = await adminDb().collection("jobs").orderBy("id").get();
  return docs.map((doc) => ({ docId: doc.id, ...doc.data() }));
}
