import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/me/route";

type Profile = { auth_user_id: string };

const verifyIdToken = vi.fn<(token: string) => Promise<{ uid: string }>>();
let profiles: Record<string, Record<string, Profile>>;

// Has only the Firestore calls that the plan allows.
const collection = vi.fn((name: string) => ({
  where: (field: "auth_user_id", operator: string, value: string) => {
    expect([field, operator]).toEqual(["auth_user_id", "=="]);
    return {
      limit: (count: number) => ({
        get: async () => ({
          empty:
            Object.values(profiles[name])
              .filter((profile) => profile[field] === value)
              .slice(0, count).length === 0,
        }),
      }),
    };
  },
}));

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({ verifyIdToken }),
  adminDb: () => ({ collection }),
}));

const getMe = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/me", {
      headers: authorization ? { Authorization: authorization } : {},
    }),
  );

beforeEach(() => {
  profiles = { candidates: {}, recruiters: {} };
  collection.mockClear();
  verifyIdToken.mockReset();
  verifyIdToken.mockResolvedValue({ uid: "u1" });
});

describe("GET /api/me without a valid ID token", () => {
  it("YB1_T4 answers 401 without the header and does not read Firestore", async () => {
    const response = await getMe();

    expect(response.status).toBe(401);
    expect((await response.json()).error).toEqual(expect.stringMatching(/\S/));
    expect(collection).not.toHaveBeenCalled();
  });

  it.each(["Basic abc", "Bearer "])(
    "YB1_T5 answers 401 for the header %j",
    async (authorization) => {
      const response = await getMe(authorization);

      expect(response.status).toBe(401);
      expect(collection).not.toHaveBeenCalled();
    },
  );

  it("YB1_T6 answers 401 for an expired token and does not repeat the token", async () => {
    verifyIdToken.mockRejectedValue(
      Object.assign(new Error("The ID token expired-token-1 has expired."), {
        code: "auth/id-token-expired",
      }),
    );

    const response = await getMe("Bearer expired-token-1");

    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("expired-token-1");
    expect(verifyIdToken.mock.calls[0][0]).toBe("expired-token-1");
  });
});

describe("GET /api/me with a valid ID token", () => {
  it("YB1_T13 gives the role candidate", async () => {
    profiles.candidates["kT3xRandomId"] = { auth_user_id: "u1" };

    const response = await getMe("Bearer t1");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ uid: "u1", roles: ["candidate"] });
  });

  it("YB1_T14 gives the role recruiter for a document with a random id", async () => {
    profiles.recruiters["kT3xRandomId"] = { auth_user_id: "u1" };

    const response = await getMe("Bearer t1");

    expect(response.status).toBe(200);
    expect((await response.json()).roles).toEqual(["recruiter"]);
  });

  it("YB1_T15 gives both roles, candidate first", async () => {
    profiles.candidates["kT3xRandomId"] = { auth_user_id: "u1" };
    profiles.recruiters["pQ9zRandomId"] = { auth_user_id: "u1" };

    const response = await getMe("Bearer t1");

    expect(response.status).toBe(200);
    expect((await response.json()).roles).toEqual(["candidate", "recruiter"]);
  });

  it("YB1_T16 gives no roles if only another account has a profile", async () => {
    profiles.recruiters["u2"] = { auth_user_id: "u2" };

    const response = await getMe("Bearer t1");

    expect(response.status).toBe(200);
    expect((await response.json()).roles).toEqual([]);
  });
});
