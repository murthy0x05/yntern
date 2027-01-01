import { v5 as uuidv5 } from "uuid";
import { candidateInitials, type CandidateFields } from "@/lib/candidate-fields";

// sync_qdrant.mjs uses the same namespace. Another one gives each candidate a second entry.
const NAMESPACE = "1b671a64-40d5-491e-99b0-da01ff1f3341";

const TIME_LIMIT_MS = 5000;

async function updateIndex(
  docId: string,
  fields: CandidateFields,
): Promise<void> {
  // Loaded here, because this code stops with an error if QDRANT_URL is not a correct address.
  const {
    qdrant,
    COLLECTION_NAME,
    EMBEDDING_MODEL,
    ensureCollection,
    buildEmbeddingText,
  } = await import("@/utils/qdrant/client");

  await ensureCollection();
  await qdrant.upsert(COLLECTION_NAME, {
    points: [
      {
        // Qdrant accepts only a UUID or a number as an id.
        id: uuidv5(docId, NAMESPACE),
        // Qdrant makes the vector from this text.
        vector: { text: buildEmbeddingText(fields), model: EMBEDDING_MODEL },
        payload: {
          firestoreDocId: docId,
          name: fields.name,
          title: fields.title,
          skills: fields.skills,
          experience_level: fields.experience_level,
          work_preference: fields.work_preference,
          country: fields.country,
          company: fields.company,
          education: fields.education,
          linkedin: fields.linkedin,
          github: fields.github,
          languages: fields.languages,
          employment_type: fields.employment_type,
          availability: fields.availability,
          relocation: fields.relocation,
          initials: candidateInitials(fields.name),
        },
      },
    ],
  });
}

// Only the stack: the other fields of the error can contain the key.
function safeReason(error: unknown): string {
  const reason =
    error instanceof Error ? (error.stack ?? error.name) : "unknown error";
  // If the key has a character that a header cannot have, the message repeats the key.
  const key = process.env.QDRANT_API_KEY?.trim();
  return key ? reason.replaceAll(key, "[key]") : reason;
}

// Never rejects: a registration succeeds without the search index.
export async function indexCandidate(
  docId: string,
  fields: CandidateFields,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeLimit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error("Qdrant did not answer in 5 seconds.")),
      TIME_LIMIT_MS,
    );
  });
  try {
    await Promise.race([updateIndex(docId, fields), timeLimit]);
  } catch (error) {
    console.error("Search index update failed:", safeReason(error));
  } finally {
    clearTimeout(timer);
  }
}
