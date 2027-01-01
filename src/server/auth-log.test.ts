import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requireUser } from "@/server/auth";
import { route } from "@/server/http";

const TOKEN = "fake-token-1";

// firebase-admin refuses each token with this error.
let refusal: Error;
// One text for each call of the console.
let log: string[];

vi.mock("@/server/firebase/admin", () => ({
  adminAuth: () => ({
    verifyIdToken: async () => {
      throw refusal;
    },
  }),
}));

const authError = (code: string, message: string, extra: object = {}) =>
  Object.assign(new Error(message), { code, ...extra });

const handler = route(async (request) =>
  Response.json(await requireUser(request)),
);

const callWithoutToken = () => handler(new Request("http://localhost/api/me"));

function callRefusedWith(error: Error) {
  refusal = error;
  return handler(
    new Request("http://localhost/api/me", {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }),
  );
}

async function expect401(
  response: Response,
  error = "Your login is not valid. Log in again.",
) {
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error });
}

// Shows that the log works, so that an empty log is a real exception.
async function expectEntryForAnotherRefusal() {
  await expect401(
    await callRefusedWith(authError("auth/argument-error", "Not a token.")),
  );
  expect(log).toHaveLength(1);
  expect(log[0]).toContain("auth/argument-error");
}

beforeEach(() => {
  log = [];
  for (const method of ["log", "info", "debug", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      // inspect also shows the stack and the extra fields of an error.
      log.push(
        args
          .map((arg) =>
            typeof arg === "string" ? arg : inspect(arg, { depth: null }),
          )
          .join(" "),
      );
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("requireUser writes to the log why firebase-admin refused a token", () => {
  it("YB2_T45 writes one entry with the code and the message", async () => {
    const message =
      "Error while making request: getaddrinfo ENOTFOUND www.googleapis.com";

    const response = await callRefusedWith(
      authError("auth/argument-error", message),
    );

    await expect401(response);
    expect(log).toHaveLength(1);
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      "ID token refused:",
      expect.any(String),
    );
    expect(log[0]).toContain("auth/argument-error");
    expect(log[0]).toContain(message);
  });

  it("YB2_T46 writes nothing for an expired token, but one entry for another refusal", async () => {
    const response = await callRefusedWith(
      authError("auth/id-token-expired", "Firebase ID token has expired."),
    );

    await expect401(response);
    expect(log).toEqual([]);

    await expectEntryForAnotherRefusal();
  });

  it("YB2_T47 does not show the token", async () => {
    const response = await callRefusedWith(
      authError("auth/argument-error", `Cannot decode ${TOKEN} as a token.`, {
        token: TOKEN,
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain(TOKEN);
    expect(log).toHaveLength(1);
    expect(log[0]).not.toContain(TOKEN);
  });

  it("YB2_T48 names the incorrect claim, but not its value from the token", async () => {
    const response = await callRefusedWith(
      authError(
        "auth/argument-error",
        'Firebase ID token has incorrect "aud" (audience) claim. Expected "yntern" but got "text-from-token".',
      ),
    );

    await expect401(response);
    const text = log.join("\n");
    expect(text).toContain('incorrect "aud" (audience) claim');
    expect(text).not.toContain("text-from-token");
  });

  it("YB2_T49 shows only the type of an error without a code", async () => {
    const response = await callRefusedWith(
      new SyntaxError(
        `Unexpected token 'e', "text-from-token" is not valid JSON`,
      ),
    );

    await expect401(response);
    const text = log.join("\n");
    expect(text).toContain("SyntaxError");
    expect(text).not.toContain("text-from-token");
  });

  it("YB2_T50 writes one line with at most 300 characters of the message", async () => {
    // The code and the fixed text of the entry have no "x".
    const message = "xxxx\nxxxx\r\nxxxx\n".padEnd(1000, "x");

    const response = await callRefusedWith(
      authError("auth/argument-error", message),
    );

    await expect401(response);
    expect(log).toHaveLength(1);
    expect(log[0]).not.toMatch(/[\r\n]/);
    const partOfMessage = log[0].match(/x.*x/)?.[0] ?? "";
    expect(partOfMessage).not.toBe("");
    expect(partOfMessage.length).toBeLessThanOrEqual(300);
  });

  it("YB2_T51 writes nothing for a request without a token, but one entry for a refused token", async () => {
    await expect401(await callWithoutToken(), "Log in to continue.");
    expect(log).toEqual([]);

    await expectEntryForAnotherRefusal();
  });
});
