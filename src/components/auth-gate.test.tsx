import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import CandidateLayout from "@/app/candidate/layout";
import RecruiterLayout from "@/app/recruiter/layout";
import { AuthGate } from "@/components/auth-gate";

type Auth = {
  user: { uid: string; displayName: string | null } | null;
  loading: boolean;
};

let auth: Auth;

vi.mock("@/lib/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const GUEST: Auth = { user: null, loading: false };
const UNKNOWN: Auth = { user: null, loading: true };
const signedIn = (displayName: string | null): Auth => ({
  user: { uid: "u1", displayName },
  loading: false,
});

const GUEST_MESSAGE = "Log in to continue.";

type Wrapper = (props: { children: ReactNode }) => ReactNode;

const wrappers: [string, Wrapper][] = [
  ["the gate", AuthGate],
  ["the candidate layout", CandidateLayout],
  ["the recruiter layout", RecruiterLayout],
];

function show(Wrapper: Wrapper, state: Auth): string {
  auth = state;
  return renderToStaticMarkup(
    <Wrapper>
      <p>Secret</p>
    </Wrapper>,
  );
}

// The texts between the tags, so that `C` is not a part of another word.
const textsOf = (html: string) =>
  html
    .split(/<[^>]*>/)
    .map((text) => text.trim())
    .filter(Boolean);

describe("the message for guests", () => {
  it.each(wrappers)(
    "YB3_T32 %s shows a guest the message and a link to /login",
    (_name, Wrapper) => {
      const html = show(Wrapper, GUEST);

      expect(html).toContain(GUEST_MESSAGE);
      expect(html).toMatch(/<a [^>]*href="\/login"/);
      expect(html).not.toContain("Secret");
    },
  );

  it.each(wrappers)(
    "YB3_T33 %s shows the page to a signed-in person and not to a guest",
    (_name, Wrapper) => {
      const html = show(Wrapper, signedIn("Asha Rao"));

      expect(html).toContain("Secret");
      expect(html).not.toContain(GUEST_MESSAGE);
      expect(show(Wrapper, GUEST)).not.toContain("Secret");
    },
  );

  it("YB3_T34 the gate shows no page and no message before Firebase knows the answer", () => {
    const html = show(AuthGate, UNKNOWN);

    expect(html).not.toContain("Secret");
    expect(html).not.toContain(GUEST_MESSAGE);
    // The same gate shows the page when Firebase knows the person.
    expect(show(AuthGate, signedIn("Asha Rao"))).toContain("Secret");
  });
});

describe("the name in the candidate menu", () => {
  function expectMenu(state: Auth, name: string, initials: string) {
    const html = show(CandidateLayout, state);

    expect(textsOf(html)).toContain(name);
    expect(textsOf(html)).toContain(initials);
    expect(html).not.toContain("Pavan Kumar");
    expect(textsOf(html)).not.toContain("PK");
  }

  it("YB3_T44 shows the display name and the initials of the account", () => {
    expectMenu(signedIn("Asha Rao"), "Asha Rao", "AR");
  });

  it.each([null, "   "])(
    "YB3_T45 shows Candidate and C for the display name %j",
    (displayName) => {
      expectMenu(signedIn(displayName), "Candidate", "C");
    },
  );

  it.each([
    ["for a guest", GUEST],
    ["before Firebase knows the answer", UNKNOWN],
  ])("YB3_T46 shows Candidate and C %s", (_name, state) => {
    expectMenu(state, "Candidate", "C");
  });
});
