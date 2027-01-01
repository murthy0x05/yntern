import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/jobs/route";

type Job = Record<string, unknown>;

// The documents of the collection `jobs`, by document id.
let jobs: Record<string, Job>;
let firestoreCalls: string[];
let beforeRead: () => Promise<void>;
let verifyIdToken: (token: string) => Promise<{ uid: string }>;

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    firestoreCalls.push(name);
    expect(name).toBe("jobs");
    return {
      orderBy: (...order: string[]) => {
        expect(order).toEqual(["id"]);
        return {
          get: async () => {
            await beforeRead();
            const docs = Object.entries(jobs)
              .sort(([, a], [, b]) => Number(a.id) - Number(b.id))
              .map(([id, job]) => ({ id, data: () => ({ ...job }) }));
            return { empty: docs.length === 0, docs };
          },
        };
      },
    };
  },
};

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({
    verifyIdToken: (token: string) => verifyIdToken(token),
  }),
  adminDb: () => db,
}));

const job = (id: number, role: string): Job => ({
  id,
  role,
  company: "Acme",
  initials: "AC",
  location: "Remote",
  posted: "2 days ago",
  salary: "$100k",
  type: "Full-time",
  skills: ["React"],
  match_score: 90,
  interest_score: 80,
});

// The fake accepts the account id as the token.
const getJobs = (headers: HeadersInit = { Authorization: "Bearer u1" }) =>
  GET(new Request("http://localhost/api/jobs", { headers }));

async function expectOnlyError(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({
    error: expect.stringMatching(/\S/),
  });
}

beforeEach(() => {
  jobs = {
    docA: job(2, "Designer"),
    docB: job(10, "Writer"),
    docC: job(1, "Developer"),
  };
  firestoreCalls = [];
  beforeRead = async () => {};
  verifyIdToken = async (token) => ({ uid: token });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/jobs checks the ID token", () => {
  it("YB3_T2 answers 401 without the header and does not use Firestore", async () => {
    await expectOnlyError(await getJobs({}), 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB3_T3 answers 401 for an expired token and gives no data", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectOnlyError(await getJobs(), 401);
  });
});

describe("GET /api/jobs gives all jobs", () => {
  // The fake lets the code read only the jobs, so the account has no profile.
  it("YB3_T9 gives the jobs 1, 2 and 10 with docId and all stored fields", async () => {
    const response = await getJobs();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      jobs: [
        { docId: "docC", ...job(1, "Developer") },
        { docId: "docA", ...job(2, "Designer") },
        { docId: "docB", ...job(10, "Writer") },
      ],
    });
  });

  it("YB3_T10 gives an empty list if there are no jobs", async () => {
    jobs = {};

    const response = await getJobs();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ jobs: [] });
  });
});

describe("GET /api/jobs if Firestore fails", () => {
  it("YB3_T40 answers a general 500", async () => {
    beforeRead = async () => {
      throw new Error("internal detail 42");
    };

    const response = await getJobs();

    expect(await response.clone().text()).not.toContain("internal detail 42");
    await expectOnlyError(response, 500);
  });
});
