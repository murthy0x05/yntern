import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/candidates/me/route";

type Profile = Record<string, unknown>;

// The profiles of each collection, by document id.
let profiles: Record<string, Record<string, Profile>>;
let firestoreCalls: string[];
let beforeRead: () => Promise<void>;
let verifyIdToken: (token: string) => Promise<{ uid: string }>;

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    firestoreCalls.push(name);
    return {
      where: (field: string, operator: string, value: string) => {
        expect([field, operator]).toEqual(["auth_user_id", "=="]);
        return {
          limit: (count: number) => ({
            get: async () => {
              await beforeRead();
              const docs = Object.entries(profiles[name])
                .filter(([, profile]) => profile[field] === value)
                .slice(0, count)
                .map(([id, profile]) => ({ id, data: () => ({ ...profile }) }));
              return { empty: docs.length === 0, docs };
            },
          }),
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

const fieldsOfU1 = {
  name: "Asha Rao",
  username: "asha",
  title: "Designer",
  skills: ["React", "Figma"],
  bio: "I design forms.",
  country: "India",
  languages: ["English", "Hindi"],
  relocation: "Yes",
  initials: "AR",
};

// The fake accepts the account id as the token.
const getProfile = (headers: HeadersInit = { Authorization: "Bearer u1" }) =>
  GET(new Request("http://localhost/api/candidates/me", { headers }));

async function expectOnlyError(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({
    error: expect.stringMatching(/\S/),
  });
}

beforeEach(() => {
  profiles = {
    candidates: {
      u2: {
        auth_user_id: "u2",
        name: "Ravi Mehta",
        title: "Writer",
        created_at: new Date("2026-01-02"),
      },
      kT3xRandomId: {
        ...fieldsOfU1,
        auth_user_id: "u1",
        created_at: new Date("2026-01-01"),
      },
    },
    recruiters: {},
  };
  firestoreCalls = [];
  beforeRead = async () => {};
  verifyIdToken = async (token) => ({ uid: token });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/candidates/me checks the ID token", () => {
  it("YB3_T2 answers 401 without the header and does not use Firestore", async () => {
    await expectOnlyError(await getProfile({}), 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB3_T3 answers 401 for an expired token and gives no data", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectOnlyError(await getProfile(), 401);
  });
});

describe("GET /api/candidates/me gives the profile of the account", () => {
  it("YB3_T4 gives the stored fields of u1 without auth_user_id and created_at", async () => {
    const response = await getProfile();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ profile: fieldsOfU1 });
  });

  it("YB3_T7 gives null for an account with only a recruiter profile", async () => {
    delete profiles.candidates.kT3xRandomId;
    profiles.recruiters.u1 = { auth_user_id: "u1", name: "Asha Rao" };

    const response = await getProfile();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ profile: null });
  });
});

describe("GET /api/candidates/me if Firestore fails", () => {
  it("YB3_T40 answers a general 500", async () => {
    beforeRead = async () => {
      throw new Error("internal detail 42");
    };

    const response = await getProfile();

    expect(await response.clone().text()).not.toContain("internal detail 42");
    await expectOnlyError(response, 500);
  });
});
