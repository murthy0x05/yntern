import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// These tests use the real src/server/firebase/admin.ts. It must stop at the key, before it calls Firebase.
const KEY = "FIREBASE_SERVICE_ACCOUNT_KEY";

async function callWithToken() {
  const { requireUser } = await import("@/server/auth");
  const { route } = await import("@/server/http");
  const handler = route(async (request) =>
    Response.json(await requireUser(request)),
  );
  return handler(
    new Request("http://localhost/api/me", {
      headers: { Authorization: "Bearer some-token" },
    }),
  );
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("requireUser without a usable service account key", () => {
  it("YB1_T9 can be imported without the key, and a request then gives a general 500", async () => {
    vi.stubEnv(KEY, undefined);
    await expect(import("@/server/auth")).resolves.toHaveProperty(
      "requireUser",
    );

    const response = await callWithToken();

    expect(response.status).toBe(500);
    const { error } = await response.json();
    expect(error).toEqual(expect.stringMatching(/\S/));
    expect(error).not.toContain(KEY);
  });

  it("YB1_T10 does not show a damaged key in the answer or in the log", async () => {
    vi.stubEnv(KEY, '{"private_key":"FAKE-123');
    const logged: string[] = [];
    for (const method of ["log", "info", "debug", "warn", "error"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        // inspect also shows the stack and the cause of an error.
        logged.push(...args.map((arg) => inspect(arg, { depth: null })));
      });
    }

    const response = await callWithToken();

    expect(response.status).toBe(500);
    const answer = await response.text();
    expect(JSON.parse(answer).error).toEqual(expect.stringMatching(/\S/));
    expect(answer).not.toContain("FAKE-123");
    expect(logged.join("\n")).not.toContain("FAKE-123");
  });
});
