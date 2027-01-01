import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/recruiters/route";

type Profile = Record<string, unknown>;

// The documents of the collection `recruiters`, by document id.
let recruiters: Map<string, Profile>;
let afterRead: () => Promise<void>;
let beforeCreate: () => Promise<void>;

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    expect(name).toBe("recruiters");
    return {
      where: (field: string, operator: string, value: string) => {
        expect([field, operator]).toEqual(["auth_user_id", "=="]);
        return {
          limit: (count: number) => ({
            get: async () => {
              const found = [...recruiters.values()]
                .filter((profile) => profile[field] === value)
                .slice(0, count);
              await afterRead();
              return { empty: found.length === 0 };
            },
          }),
        };
      },
      doc: (id: string) => ({
        create: async (data: Profile) => {
          await beforeCreate();
          if (recruiters.has(id)) {
            throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          }
          recruiters.set(id, data);
        },
      }),
    };
  },
};

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({ verifyIdToken: async () => ({ uid: "u1" }) }),
  adminDb: () => db,
}));

const send = (body: string, headers: HeadersInit) =>
  POST(
    new Request("http://localhost/api/recruiters", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body,
    }),
  );

const register = (body: unknown) =>
  send(JSON.stringify(body), { Authorization: "Bearer t1" });

async function expectRefusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect((await response.json()).error).toEqual(expect.stringMatching(/\S/));
  expect(recruiters.size).toBe(0);
}

beforeEach(() => {
  recruiters = new Map();
  afterRead = async () => {};
  beforeCreate = async () => {};
});

describe("POST /api/recruiters stores a profile", () => {
  it("YB1_T22 stores exactly three fields and answers 201", async () => {
    const response = await register({ name: "Asha", company: "Acme" });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ created: true });
    expect([...recruiters]).toStrictEqual([
      ["u1", { auth_user_id: "u1", name: "Asha", company: "Acme" }],
    ]);
  });

  it("YB1_T23 does not store username and country", async () => {
    const response = await register({
      name: "Asha",
      company: "Acme",
      username: "asha",
      country: "India",
    });

    expect(response.status).toBe(201);
    expect([...recruiters.values()]).toStrictEqual([
      { auth_user_id: "u1", name: "Asha", company: "Acme" },
    ]);
  });

  it("YB1_T29 does not need a username", async () => {
    const response = await register({ name: "Asha", company: "Acme" });

    expect(response.status).toBe(201);
  });

  it("YB1_T8 takes the account id from the token and not from the body", async () => {
    const response = await register({
      name: "Asha",
      company: "Acme",
      auth_user_id: "u2",
    });

    expect(response.status).toBe(201);
    expect([...recruiters.values()]).toStrictEqual([
      { auth_user_id: "u1", name: "Asha", company: "Acme" },
    ]);
  });
});

describe("POST /api/recruiters refuses a request", () => {
  it("YB1_T7 answers 401 without a token and stores nothing", async () => {
    const response = await send(
      JSON.stringify({ name: "Asha", company: "Acme" }),
      {},
    );

    await expectRefusal(response, 401);
  });

  it("YB1_T25 answers 400 without a company and stores nothing", async () => {
    await expectRefusal(await register({ name: "Asha" }), 400);
  });

  it("YB1_T26 answers 400 without a name and stores nothing", async () => {
    await expectRefusal(await register({ company: "Acme" }), 400);
  });

  it.each(["   ", 5])(
    "YB1_T27 answers 400 for the company %j and stores nothing",
    async (company) => {
      await expectRefusal(await register({ name: "Asha", company }), 400);
    },
  );

  it.each(["this is not JSON", "null"])(
    "YB1_T28 answers 400 for the body %s",
    async (body) => {
      await expectRefusal(await send(body, { Authorization: "Bearer t1" }), 400);
    },
  );

  it.each(["read", "create"])(
    "YB1_T42 answers a general 500 if the Firestore %s fails",
    async (call) => {
      const fail = async () => {
        throw new Error("internal detail 42");
      };
      if (call === "read") afterRead = fail;
      else beforeCreate = fail;

      const response = await register({ name: "Asha", company: "Acme" });

      expect(response.status).toBe(500);
      const answer = await response.text();
      expect(JSON.parse(answer).error).toEqual(expect.stringMatching(/\S/));
      expect(answer).not.toContain("internal detail 42");
    },
  );
});

describe("POST /api/recruiters for an account that registers again", () => {
  it("YB1_T33 stores one profile for two requests at the same time", async () => {
    // Both requests look for a profile before one of them creates it.
    let reads = 0;
    let release = () => {};
    const bothHaveRead = new Promise<void>((resolve) => (release = resolve));
    afterRead = () => {
      reads += 1;
      if (reads === 2) release();
      return bothHaveRead;
    };

    const responses = await Promise.all([
      register({ name: "Asha", company: "Acme" }),
      register({ name: "Asha", company: "Acme" }),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect([...recruiters.values()]).toStrictEqual([
      { auth_user_id: "u1", name: "Asha", company: "Acme" },
    ]);
  });

  it("YB1_T34 creates no document if an old profile has a random id", async () => {
    recruiters.set("kT3xRandomId", {
      auth_user_id: "u1",
      name: "Asha",
      company: "Acme",
    });

    const response = await register({ name: "Asha", company: "Acme" });

    expect(response.status).toBe(200);
    expect([...recruiters.keys()]).toEqual(["kT3xRandomId"]);
  });

  it("YB1_T38 keeps the first profile unchanged", async () => {
    recruiters.set("u1", { auth_user_id: "u1", name: "Asha", company: "Acme" });

    const response = await register({ name: "Ria", company: "Other" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ created: false });
    expect([...recruiters]).toStrictEqual([
      ["u1", { auth_user_id: "u1", name: "Asha", company: "Acme" }],
    ]);
  });
});
