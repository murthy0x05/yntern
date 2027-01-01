import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/chats/route";

type Fields = Record<string, unknown>;
type Call = "chats" | "messages";

// The chats and their messages, by the document id of the chat.
let chats: Record<string, Fields>;
let messages: Record<string, Fields[]>;
let firestoreCalls: string[];
let failingCall: Call | undefined;
let verifyIdToken: (token: string) => Promise<{ uid: string }>;

function failAt(call: Call) {
  if (call === failingCall) throw new Error("internal detail 42");
}

// Has only the Firestore calls that the plan allows.
const db = {
  collection: (name: string) => {
    firestoreCalls.push(name);
    expect(name).toBe("chats");
    return {
      where: (field: string, operator: string, value: string) => {
        expect(["candidate_user_id", "recruiter_user_id"]).toContain(field);
        expect(operator).toBe("==");
        return {
          get: async () => {
            failAt("chats");
            const docs = Object.entries(chats)
              .filter(([, chat]) => chat[field] === value)
              .map(([id, chat]) => ({ id, data: () => ({ ...chat }) }));
            return { empty: docs.length === 0, docs };
          },
        };
      },
      doc: (chatId: string) => ({
        collection: (child: string) => {
          expect(child).toBe("messages");
          return {
            orderBy: (...order: string[]) => {
              expect(order).toEqual(["created_at"]);
              return {
                get: async () => {
                  failAt("messages");
                  const docs = [...(messages[chatId] ?? [])]
                    .sort((a, b) =>
                      String(a.created_at).localeCompare(String(b.created_at)),
                    )
                    .map((message, i) => ({
                      id: `m${i}`,
                      data: () => ({ ...message }),
                    }));
                  return { empty: docs.length === 0, docs };
                },
              };
            },
          };
        },
      }),
    };
  },
};

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({
    verifyIdToken: (token: string) => verifyIdToken(token),
  }),
  adminDb: () => db,
}));

const details = {
  company: "Acme",
  role: "Designer",
  initials: "AC",
  candidateName: "Asha Rao",
  status: "Awaiting Review",
};

const owners = (candidate: string, recruiter: string) => ({
  candidate_user_id: candidate,
  recruiter_user_id: recruiter,
});

// The fake accepts the account id as the token.
const getChats = (uid: string, query: string) =>
  GET(
    new Request(`http://localhost/api/chats${query}`, {
      headers: uid ? { Authorization: `Bearer ${uid}` } : {},
    }),
  );

async function chatsOf(uid: string, side: "candidate" | "recruiter") {
  const response = await getChats(uid, `?side=${side}`);
  expect(response.status).toBe(200);
  return (await response.json()).chats;
}

async function expectOnlyError(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({
    error: expect.stringMatching(/\S/),
  });
}

beforeEach(() => {
  chats = {
    c1: { ...details, ...owners("u1", "u2") },
    c3: { ...details, ...owners("u3", "u4") },
  };
  messages = {};
  firestoreCalls = [];
  failingCall = undefined;
  verifyIdToken = async (token) => ({ uid: token });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/chats checks the ID token", () => {
  it("YB3_T2 answers 401 without the header and does not use Firestore", async () => {
    await expectOnlyError(await getChats("", "?side=candidate"), 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB3_T3 answers 401 for an expired token and gives no data", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectOnlyError(await getChats("u1", "?side=candidate"), 401);
  });
});

describe("GET /api/chats gives only the chats of the account", () => {
  it("YB3_T14 gives c1 to its two people, without their account ids", async () => {
    // The strict comparison also refuses the two owner fields.
    const c1 = { id: "c1", ...details, messages: [] };

    expect(await chatsOf("u1", "candidate")).toStrictEqual([c1]);
    expect(await chatsOf("u2", "recruiter")).toStrictEqual([c1]);
  });

  it("YB3_T15 gives an account with both roles only the chats of the side", async () => {
    chats.c4 = { ...details, ...owners("u5", "u1") };

    const ids = (list: { id: string }[]) => list.map(({ id }) => id);

    expect(ids(await chatsOf("u1", "candidate"))).toEqual(["c1"]);
    expect(ids(await chatsOf("u1", "recruiter"))).toEqual(["c4"]);
  });

  it("YB3_T16 gives the oldest message first, each with its four fields", async () => {
    const message = (sender: string, text: string, day: string) => ({
      sender,
      text,
      time: "04:05 PM",
      created_at: `2026-01-${day}T10:35:00.000Z`,
    });
    const first = message("ai", "Hello", "01");
    const second = message("candidate", "Hi", "02");
    const third = message("ai", "Are you free?", "03");
    messages.c1 = [second, third, first];

    const [c1] = await chatsOf("u1", "candidate");

    expect(c1.messages).toStrictEqual([first, second, third]);
  });

  it.each(["", "?side=admin"])(
    "YB3_T17 answers 400 for the query %j",
    async (query) => {
      await expectOnlyError(await getChats("u1", query), 400);
    },
  );

  it.each([
    ["missing", {}, {}],
    ["empty", { recruiter_user_id: "" }, { candidate_user_id: "" }],
  ])(
    "YB3_T19 hides a chat if an owner field is %s",
    async (_name, noRecruiter, noCandidate) => {
      chats = {
        c2: { ...details, candidate_user_id: "u1", ...noRecruiter },
        c5: { ...details, recruiter_user_id: "u1", ...noCandidate },
        c6: { ...details },
      };

      expect(await chatsOf("u1", "candidate")).toEqual([]);
      expect(await chatsOf("u1", "recruiter")).toEqual([]);
    },
  );

  it("YB3_T36 gives an empty list to an account without chats", async () => {
    delete chats.c3;

    expect(await chatsOf("u3", "candidate")).toEqual([]);
    expect(await chatsOf("u3", "recruiter")).toEqual([]);
  });
});

describe("GET /api/chats if Firestore fails", () => {
  it.each(["chats", "messages"] as const)(
    "YB3_T40 answers a general 500 if the read of the %s fails",
    async (call) => {
      failingCall = call;

      const response = await getChats("u1", "?side=candidate");

      expect(await response.clone().text()).not.toContain("internal detail 42");
      await expectOnlyError(response, 500);
    },
  );
});
