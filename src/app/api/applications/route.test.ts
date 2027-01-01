import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/applications/route";

type Application = Record<string, unknown>;

// The documents of the collection `applications`, by document id.
let applications: Record<string, Application>;
let firestoreCalls: string[];
let beforeRead: () => Promise<void>;
let verifyIdToken: (token: string) => Promise<{ uid: string }>;

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    firestoreCalls.push(name);
    expect(name).toBe("applications");
    return {
      orderBy: (...order: string[]) => {
        expect(order).toEqual(["created_at", "desc"]);
        return {
          get: async () => {
            await beforeRead();
            const docs = Object.entries(applications)
              .sort(([, a], [, b]) =>
                String(b.created_at).localeCompare(String(a.created_at)),
              )
              .map(([id, application]) => ({ id, data: () => ({ ...application }) }));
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

const january = {
  company: "Acme",
  role: "Designer",
  stage: "Applied",
  status: "Applied",
  created_at: "2026-01-01T00:00:00.000Z",
};

const february = {
  company: "Globex",
  role: "Writer",
  stage: "Interview",
  status: "Interview Scheduled",
  created_at: "2026-02-01T00:00:00.000Z",
};

// The fake accepts the account id as the token.
const getApplications = (headers: HeadersInit = { Authorization: "Bearer u1" }) =>
  GET(new Request("http://localhost/api/applications", { headers }));

async function expectOnlyError(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({
    error: expect.stringMatching(/\S/),
  });
}

beforeEach(() => {
  applications = { docA: january, docB: february };
  firestoreCalls = [];
  beforeRead = async () => {};
  verifyIdToken = async (token) => ({ uid: token });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/applications checks the ID token", () => {
  it("YB3_T2 answers 401 without the header and does not use Firestore", async () => {
    await expectOnlyError(await getApplications({}), 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB3_T3 answers 401 for an expired token and gives no data", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectOnlyError(await getApplications(), 401);
  });
});

describe("GET /api/applications gives all applications", () => {
  it("YB3_T11 gives u1 and u2 both applications, with February first", async () => {
    for (const uid of ["u1", "u2"]) {
      const response = await getApplications({ Authorization: `Bearer ${uid}` });

      expect(response.status).toBe(200);
      expect(await response.json()).toStrictEqual({
        applications: [
          { ...february, id: "docB" },
          { ...january, id: "docA" },
        ],
      });
    }
  });

  it("YB3_T12 gives the document id and not the stored field id", async () => {
    applications = { docA: { ...january, id: "old" } };

    const response = await getApplications();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      applications: [{ ...january, id: "docA" }],
    });
  });
});

describe("GET /api/applications if Firestore fails", () => {
  it("YB3_T40 answers a general 500", async () => {
    beforeRead = async () => {
      throw new Error("internal detail 42");
    };

    const response = await getApplications();

    expect(await response.clone().text()).not.toContain("internal detail 42");
    await expectOnlyError(response, 500);
  });
});
