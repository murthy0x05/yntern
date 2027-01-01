import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, callApi } from "@/lib/api";

const user = { getIdToken: async () => "t1" };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("callApi", () => {
  it("YB1_T20 sends the ID token with a GET request", async () => {
    fetchMock.mockResolvedValue(Response.json({ uid: "u1", roles: [] }));

    const answer = await callApi(user, "/api/me");

    expect(answer).toEqual({ uid: "u1", roles: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/me");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer t1");
  });

  it("YB1_T20 sends the ID token with a POST request and its body", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ created: true }, { status: 201 }),
    );
    const body = { name: "Asha", company: "Acme" };

    const answer = await callApi(user, "/api/recruiters", {
      method: "POST",
      body,
    });

    expect(answer).toEqual({ created: true });
    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/recruiters");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(body);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer t1");
  });

  it("YB1_T43 throws a clear ApiError if the server does not answer", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const error: unknown = await callApi(user, "/api/me").catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      message: "Cannot reach the server. Try again.",
    });
  });

  it("YB1_T43 throws a clear ApiError if the server answers 500 with HTML", async () => {
    fetchMock.mockResolvedValue(
      new Response("<!DOCTYPE html><h1>Internal Server Error</h1>", {
        status: 500,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const error: unknown = await callApi(user, "/api/me").catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    const { status, message } = error as ApiError;
    expect(status).toBe(500);
    expect(message.trim()).not.toBe("");
    expect(message).not.toMatch(/JSON|token|</i);
  });
});
