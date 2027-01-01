import { inspect } from "node:util";
import { FieldValue } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/candidates/route";

type Profile = Record<string, unknown>;
type Point = { payload: Record<string, unknown> };

// The documents of the collection `candidates`, by document id.
let candidates: Map<string, Profile>;
let firestoreCalls: string[];
let afterRead: () => Promise<void>;
let beforeCreate: () => Promise<void>;
let verifyIdToken: () => Promise<object>;

// The entries that the backend sent to the search index.
let indexed: Point[];
let qdrantCalls: string[];
let answerOfQdrant: () => Promise<void>;
// The finished creations and the index updates, in their order.
let order: string[];

let log: string[];

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    expect(name).toBe("candidates");
    return {
      where: (field: string, operator: string, value: string) => {
        expect([field, operator]).toEqual(["auth_user_id", "=="]);
        return {
          limit: (count: number) => ({
            get: async () => {
              firestoreCalls.push("get");
              const found = [...candidates.values()]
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
          firestoreCalls.push("create");
          await beforeCreate();
          if (candidates.has(id)) {
            throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          }
          candidates.set(id, data);
          order.push("stored");
        },
      }),
    };
  },
};

// Has only the Qdrant names that the plan allows.
function fakeQdrant() {
  return {
    COLLECTION_NAME: "candidates",
    EMBEDDING_MODEL: "fake-model",
    ensureCollection: async () => {
      qdrantCalls.push("ensureCollection");
    },
    buildEmbeddingText: () => "fake text",
    qdrant: {
      upsert: async (_collection: string, { points }: { points: Point[] }) => {
        qdrantCalls.push("upsert");
        order.push("indexed");
        indexed.push(...points);
        await answerOfQdrant();
      },
    },
  };
}

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({ verifyIdToken: () => verifyIdToken() }),
  adminDb: () => db,
}));

vi.mock("@/utils/qdrant/client", () => fakeQdrant());

// The nine required fields.
const required = {
  name: "Asha Rao",
  username: "asha",
  title: "Designer",
  skills: ["React", "Figma"],
  experience_level: "3–5 years",
  work_preference: "Remote",
  country: "India",
  employment_type: ["Full-time"],
  availability: "Immediately",
};

const complete = {
  ...required,
  bio: "I design forms.",
  company: "Acme",
  education: "B.Des",
  linkedin: "https://linkedin.com/in/asha",
  github: "https://github.com/asha",
  languages: ["English", "Hindi"],
  relocation: "Yes",
};

const request = (body: string, headers: HeadersInit) =>
  new Request("http://localhost/api/candidates", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });

const send = (body: string) =>
  POST(request(body, { Authorization: "Bearer t1" }));

const register = (body: unknown) => send(JSON.stringify(body));

function without(field: string): Profile {
  const body: Profile = { ...complete };
  delete body[field];
  return body;
}

async function expectRefusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect((await response.json()).error).toEqual(expect.stringMatching(/\S/));
  expect(candidates.size).toBe(0);
}

// Checks the time of the server and gives the other fields of the profile of u1.
function storedFields(): Profile {
  expect([...candidates.keys()]).toEqual(["u1"]);
  const { created_at, ...fields } = candidates.get("u1")!;
  expect(created_at).toBeInstanceOf(FieldValue);
  expect(FieldValue.serverTimestamp().isEqual(created_at as FieldValue)).toBe(
    true,
  );
  return fields;
}

beforeEach(() => {
  candidates = new Map();
  firestoreCalls = [];
  afterRead = async () => {};
  beforeCreate = async () => {};
  verifyIdToken = async () => ({ uid: "u1" });
  indexed = [];
  qdrantCalls = [];
  answerOfQdrant = async () => {};
  order = [];
  log = [];
  for (const method of ["log", "info", "debug", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      // inspect also shows the stack and the extra fields of an error.
      log.push(...args.map((arg) => inspect(arg, { depth: null })));
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/candidates checks the ID token", () => {
  it("YB2_T2 answers 401 without a token and does not use Firestore", async () => {
    const response = await POST(request(JSON.stringify(complete), {}));

    await expectRefusal(response, 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB2_T3 answers 401 for an expired token and stores nothing", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectRefusal(await register(complete), 401);
  });

  it("YB2_T4 takes the account id from the token and not from the body", async () => {
    const response = await register({ ...complete, auth_user_id: "u2" });

    expect(response.status).toBe(201);
    expect(storedFields().auth_user_id).toBe("u1");
  });
});

describe("POST /api/candidates stores a profile", () => {
  it("YB2_T5 stores exactly the 19 fields and answers 201", async () => {
    const response = await register(complete);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ created: true });
    // These 18 fields and created_at.
    expect(storedFields()).toStrictEqual({
      auth_user_id: "u1",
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
      initials: "AR",
    });
  });

  it("YB2_T6 gives the empty optional fields the values of today", async () => {
    const response = await register(required);

    expect(response.status).toBe(201);
    expect(storedFields()).toStrictEqual({
      ...required,
      auth_user_id: "u1",
      initials: "AR",
      bio: "",
      company: "",
      education: "",
      linkedin: "",
      github: "",
      languages: [],
      relocation: "No",
    });
  });

  it("YB2_T7 ignores initials, created_at and an unknown field of the body", async () => {
    const response = await register({
      ...complete,
      initials: "ZZ",
      created_at: "2020-01-01",
      admin: true,
    });

    expect(response.status).toBe(201);
    // storedFields checks that created_at is the time of the server.
    expect(storedFields()).toStrictEqual({
      ...complete,
      auth_user_id: "u1",
      initials: "AR",
    });
  });

  it("YB2_T8 stores the title exactly as the person typed it", async () => {
    const title = "Frontend Developer, React Developer";

    const response = await register({ ...complete, title });

    expect(response.status).toBe(201);
    expect(storedFields().title).toBe(title);
  });
});

describe("POST /api/candidates refuses a body that is not correct", () => {
  it.each(Object.keys(required))(
    "YB2_T9 answers 400 without %s and stores nothing",
    async (field) => {
      await expectRefusal(await register(without(field)), 400);
    },
  );

  it.each([
    { name: "   " },
    { title: "   " },
    { skills: [] },
    { employment_type: [] },
  ])("YB2_T10 answers 400 for the empty value %j", async (empty) => {
    await expectRefusal(await register({ ...complete, ...empty }), 400);
  });

  it.each([{ skills: "React" }, { skills: [5] }, { bio: 5 }])(
    "YB2_T11 answers 400 for the wrong type %j",
    async (wrong) => {
      await expectRefusal(await register({ ...complete, ...wrong }), 400);
    },
  );

  it.each(["this is not JSON", "null"])(
    "YB2_T12 answers 400 for the body %s",
    async (body) => {
      await expectRefusal(await send(body), 400);
    },
  );

  describe.each(["google.com", "github.com"])("after %s", (provider) => {
    it.each([
      ["an empty name", { ...complete, name: "" }],
      ["no name", without("name")],
      ["an empty username", { ...complete, username: "" }],
      ["no username", without("username")],
    ])("YB2_T39 answers 400 for %s", async (_name, body) => {
      verifyIdToken = async () => ({
        uid: "u1",
        firebase: { sign_in_provider: provider },
      });

      await expectRefusal(await register(body), 400);
    });
  });
});

describe("POST /api/candidates updates the search index", () => {
  it("YB2_T18 updates the index one time, after it stored the profile", async () => {
    // A slow creation, so that an update that does not wait for it comes first.
    beforeCreate = () => new Promise((resolve) => setTimeout(resolve, 50));

    const response = await register({ ...complete, name: "Asha" });

    expect(response.status).toBe(201);
    expect(order).toEqual(["stored", "indexed"]);
    expect(indexed).toHaveLength(1);
    expect(indexed[0].payload).toMatchObject({
      firestoreDocId: "u1",
      name: "Asha",
    });
  });

  it("YB2_T22 answers 201 and logs one error if Qdrant refuses the update", async () => {
    answerOfQdrant = async () => {
      throw new Error("Forbidden");
    };

    const response = await register(complete);

    expect(response.status).toBe(201);
    expect(storedFields().name).toBe("Asha Rao");
    expect(qdrantCalls).toContain("upsert");
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("YB2_T25 does not show an extra field of the Qdrant error", async () => {
    answerOfQdrant = async () => {
      throw Object.assign(new Error("Forbidden"), {
        headers: { "api-key": "FAKE-KEY-1" },
      });
    };

    const response = await register(complete);

    expect(response.status).toBe(201);
    expect(await response.text()).not.toContain("FAKE-KEY-1");
    expect(log).not.toEqual([]);
    expect(log.join("\n")).not.toContain("FAKE-KEY-1");
  });

  describe("with the real Qdrant code", () => {
    beforeEach(() => {
      vi.doUnmock("@/utils/qdrant/client");
      vi.resetModules();
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.doMock("@/utils/qdrant/client", () => fakeQdrant());
      vi.resetModules();
    });

    it("YB2_T24 answers 201 if QDRANT_URL is not a correct address", async () => {
      vi.stubEnv("QDRANT_URL", "not an address");
      vi.stubEnv("QDRANT_API_KEY", "FAKE-KEY-1");
      // The real code stops at the address, before it calls Qdrant.
      await expect(import("@/utils/qdrant/client")).rejects.toThrow();
      const { POST: post } = await import("@/app/api/candidates/route");

      const response = await post(
        request(JSON.stringify(complete), { Authorization: "Bearer t1" }),
      );

      expect(response.status).toBe(201);
      expect(storedFields().name).toBe("Asha Rao");
    });
  });
});

describe("POST /api/candidates for an account that registers again", () => {
  it("YB2_T27 stores one profile for two requests at the same time", async () => {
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
      register(complete),
      register(complete),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect(storedFields().auth_user_id).toBe("u1");
    expect(indexed).toHaveLength(1);
  });

  it("YB2_T28 creates no document if an old profile has a random id", async () => {
    candidates.set("kT3xRandomId", { ...complete, auth_user_id: "u1" });

    const response = await register(complete);

    expect(response.status).toBe(200);
    expect([...candidates.keys()]).toEqual(["kT3xRandomId"]);
  });

  it("YB2_T29 keeps the first profile and does not call Qdrant", async () => {
    const first = { ...complete, auth_user_id: "u1", title: "Designer" };
    candidates.set("u1", { ...first });

    const response = await register({ ...complete, title: "Writer" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ created: false });
    expect([...candidates]).toStrictEqual([["u1", first]]);
    expect(qdrantCalls).toEqual([]);
  });
});

describe("POST /api/candidates if Firestore fails", () => {
  const failAt = (call: string, fail: () => Promise<void>) => {
    if (call === "search") afterRead = fail;
    else beforeCreate = fail;
  };

  it.each(["search", "creation"])(
    "YB2_T34 stores one profile at the second try after the %s failed",
    async (call) => {
      let works = false;
      failAt(call, async () => {
        if (!works) throw new Error("UNAVAILABLE");
      });

      const first = await register(complete);
      works = true;
      const second = await register(complete);

      expect(first.status).toBe(500);
      expect(second.status).toBe(201);
      expect(storedFields().auth_user_id).toBe("u1");
    },
  );

  it.each(["search", "creation"])(
    "YB2_T38 answers a general 500 and does not call Qdrant if the %s fails",
    async (call) => {
      failAt(call, async () => {
        throw new Error("internal detail 42");
      });

      const response = await register(complete);

      expect(response.status).toBe(500);
      const answer = await response.text();
      expect(JSON.parse(answer).error).toEqual(expect.stringMatching(/\S/));
      expect(answer).not.toContain("internal detail 42");
      expect(qdrantCalls).toEqual([]);
    },
  );
});
