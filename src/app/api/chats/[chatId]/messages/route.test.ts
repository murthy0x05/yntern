import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chats/[chatId]/messages/route";

type Fields = Record<string, unknown>;
type Call = "read" | "add";

// The time of the server in all tests of this file.
const NOW = "2026-03-01T10:35:00.000Z";

// The chats, by document id.
let chats: Record<string, Fields>;
let stored: { chatId: string; message: Fields }[];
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
      doc: (chatId: string) => {
        // The real Firestore also refuses this id.
        if (chatId.includes("/")) throw new Error("Not a path of a document.");
        return {
          get: async () => {
            failAt("read");
            const chat = chats[chatId];
            return {
              exists: chat !== undefined,
              data: () => chat && { ...chat },
            };
          },
          collection: (child: string) => {
            expect(child).toBe("messages");
            return {
              add: async (message: Fields) => {
                failAt("add");
                stored.push({ chatId, message });
                return { id: "m1" };
              },
            };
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

const hello = { side: "candidate", text: "Hello", time: "04:05 PM" };

function without(field: keyof typeof hello): Fields {
  const body: Fields = { ...hello };
  delete body[field];
  return body;
}

// The fake accepts the account id as the token.
const post = (uid: string, chatId: string, body: string) =>
  POST(
    new Request(
      `http://localhost/api/chats/${encodeURIComponent(chatId)}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid && { Authorization: `Bearer ${uid}` }),
        },
        body,
      },
    ),
    { params: Promise.resolve({ chatId }) },
  );

const send = (uid: string, chatId: string, body: unknown) =>
  post(uid, chatId, JSON.stringify(body));

// Gives the text of the error.
async function expectRefusal(
  response: Response,
  status: number,
): Promise<string> {
  expect(response.status).toBe(status);
  const answer = await response.json();
  expect(answer).toEqual({ error: expect.stringMatching(/\S/) });
  expect(stored).toEqual([]);
  return answer.error;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOW) });
  chats = {
    c1: { company: "Acme", candidate_user_id: "u1", recruiter_user_id: "u2" },
  };
  stored = [];
  firestoreCalls = [];
  failingCall = undefined;
  verifyIdToken = async (token) => ({ uid: token });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /api/chats/{chatId}/messages checks the ID token", () => {
  it("YB3_T2 answers 401 without the header and does not use Firestore", async () => {
    await expectRefusal(await send("", "c1", hello), 401);
    expect(firestoreCalls).toEqual([]);
  });

  it("YB3_T3 answers 401 for an expired token and stores nothing", async () => {
    verifyIdToken = async () => {
      throw Object.assign(new Error("Firebase ID token has expired."), {
        code: "auth/id-token-expired",
      });
    };

    await expectRefusal(await send("u1", "c1", hello), 401);
  });
});

describe("POST /api/chats/{chatId}/messages stores a message", () => {
  it("YB3_T21 stores exactly the four fields for the candidate", async () => {
    const message = {
      sender: "candidate",
      text: "Hello",
      time: "04:05 PM",
      created_at: NOW,
    };

    const response = await send("u1", "c1", hello);

    expect(response.status).toBe(201);
    expect(await response.json()).toStrictEqual({ message });
    expect(stored).toStrictEqual([{ chatId: "c1", message }]);
  });

  it("YB3_T22 stores the sender ai for the recruiter", async () => {
    const response = await send("u2", "c1", {
      side: "recruiter",
      text: "Welcome",
      time: "04:06 PM",
    });

    expect(response.status).toBe(201);
    expect(stored).toHaveLength(1);
    expect(stored[0].message).toMatchObject({ sender: "ai", text: "Welcome" });
  });

  it("YB3_T23 ignores sender, created_at and an unknown field of the body", async () => {
    const response = await send("u1", "c1", {
      ...hello,
      sender: "ai",
      created_at: "2020-01-01",
      admin: true,
    });

    expect(response.status).toBe(201);
    expect(stored.map(({ message }) => message)).toStrictEqual([
      {
        sender: "candidate",
        text: "Hello",
        time: "04:05 PM",
        created_at: NOW,
      },
    ]);
  });

  it("YB3_T31 stores the spaces at the start and at the end", async () => {
    const response = await send("u1", "c1", { ...hello, text: "  Hello  " });

    expect(response.status).toBe(201);
    expect(stored.map(({ message }) => message.text)).toEqual(["  Hello  "]);
  });
});

describe("POST /api/chats/{chatId}/messages refuses other accounts", () => {
  it("YB3_T20 answers 404 for a chat with only one owner field", async () => {
    chats.c2 = { company: "Acme", candidate_user_id: "u1" };

    await expectRefusal(await send("u1", "c2", hello), 404);
  });

  it.each(["candidate", "recruiter"])(
    "YB3_T26 answers 404 to a person outside the chat for the side %s",
    async (side) => {
      await expectRefusal(await send("u3", "c1", { ...hello, side }), 404);
    },
  );

  it("YB3_T27 answers 404 to the candidate for the side recruiter", async () => {
    await expectRefusal(
      await send("u1", "c1", { ...hello, side: "recruiter" }),
      404,
    );
  });

  it.each(["unknown", "a/b"])(
    "YB3_T28 answers for the chat id %s as for a chat of other people",
    async (chatId) => {
      chats.c3 = { candidate_user_id: "u3", recruiter_user_id: "u4" };
      const ofOthers = await expectRefusal(await send("u1", "c3", hello), 404);

      const error = await expectRefusal(await send("u1", chatId, hello), 404);

      expect(error).toBe(ofOthers);
    },
  );
});

describe("POST /api/chats/{chatId}/messages refuses a body that is not correct", () => {
  it.each([
    without("text"),
    { ...hello, text: "   " },
    { ...hello, text: 5 },
    without("time"),
    { ...hello, side: "admin" },
  ])("YB3_T29 answers 400 for %j", async (body) => {
    await expectRefusal(await send("u1", "c1", body), 400);
  });

  it.each(["this is not JSON", "null"])(
    "YB3_T30 answers 400 for the body %s",
    async (body) => {
      await expectRefusal(await post("u1", "c1", body), 400);
    },
  );
});

describe("POST /api/chats/{chatId}/messages if Firestore fails", () => {
  it.each(["read", "add"] as const)(
    "YB3_T40 answers a general 500 if the call %s fails",
    async (call) => {
      failingCall = call;

      const response = await send("u1", "c1", hello);

      expect(await response.clone().text()).not.toContain("internal detail 42");
      await expectRefusal(response, 500);
    },
  );
});
