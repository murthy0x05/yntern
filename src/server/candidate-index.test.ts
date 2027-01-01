import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CandidateFields } from "@/lib/candidate-fields";
import { indexCandidate } from "@/server/candidate-index";

type Point = {
  id: string;
  vector: unknown;
  payload: Record<string, unknown>;
};

let ensureCollection: () => Promise<void>;
let upsert: (collection: string, data: { points: Point[] }) => Promise<unknown>;

vi.mock("@/utils/qdrant/client", () => ({
  COLLECTION_NAME: "fake-collection",
  EMBEDDING_MODEL: "fake-model",
  ensureCollection: () => ensureCollection(),
  buildEmbeddingText: ({ name }: { name: string }) => `text of ${name}`,
  qdrant: {
    upsert: (collection: string, data: { points: Point[] }) =>
      upsert(collection, data),
  },
}));

const asha: CandidateFields = {
  name: "Asha Rao",
  username: "asha",
  title: "Designer",
  skills: ["React", "Figma"],
  bio: "I design forms.",
  experience_level: "3–5 years",
  work_preference: "Remote",
  country: "India",
  company: "Acme",
  education: "B.Des",
  linkedin: "https://linkedin.com/in/asha",
  github: "https://github.com/asha",
  languages: ["English", "Hindi"],
  employment_type: ["Full-time"],
  availability: "Immediately",
  relocation: "Yes",
};

beforeEach(() => {
  ensureCollection = async () => {};
  upsert = async () => ({});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("indexCandidate", () => {
  it("YB2_T19 writes exactly the 16 fields, and the same document id gives the same entry id", async () => {
    const updates: [string, { points: Point[] }][] = [];
    upsert = async (...update) => updates.push(update);

    await indexCandidate("u1", asha);
    await indexCandidate("u1", asha);
    await indexCandidate("u2", asha);

    expect(updates.map(([collection]) => collection)).toEqual(
      Array(3).fill("fake-collection"),
    );
    const points = updates.flatMap(([, data]) => data.points);
    expect(points).toHaveLength(3);
    expect(points[0].vector).toEqual({
      text: "text of Asha Rao",
      model: "fake-model",
    });
    expect(points[0].payload).toStrictEqual({
      firestoreDocId: "u1",
      name: "Asha Rao",
      title: "Designer",
      skills: ["React", "Figma"],
      experience_level: "3–5 years",
      work_preference: "Remote",
      country: "India",
      company: "Acme",
      education: "B.Des",
      linkedin: "https://linkedin.com/in/asha",
      github: "https://github.com/asha",
      languages: ["English", "Hindi"],
      employment_type: ["Full-time"],
      availability: "Immediately",
      relocation: "Yes",
      initials: "AR",
    });
    // Qdrant accepts only a UUID or a number as an id.
    expect(points[0].id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    expect(points[1].id).toBe(points[0].id);
    expect(points[2].id).not.toBe(points[0].id);
  });

  it.each(["ensureCollection", "upsert"])(
    "YB2_T23 stops after 5 seconds if Qdrant never answers %s",
    async (call) => {
      vi.useFakeTimers();
      let reportCall = () => {};
      const qdrantIsCalled = new Promise<void>(
        (resolve) => (reportCall = resolve),
      );
      const neverAnswer = () => {
        reportCall();
        return new Promise<never>(() => {});
      };
      if (call === "upsert") upsert = neverAnswer;
      else ensureCollection = neverAnswer;

      let ended = false;
      const update = indexCandidate("u1", asha).then(() => {
        ended = true;
      });
      await Promise.race([qdrantIsCalled, update]);

      await vi.advanceTimersByTimeAsync(4999);
      expect(ended).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(ended).toBe(true);
      await update;
      expect(console.error).toHaveBeenCalled();
    },
  );
});
