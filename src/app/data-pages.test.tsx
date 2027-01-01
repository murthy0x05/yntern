import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ApplicationsPage from "@/app/candidate/applications/page";
import CandidateChatPage from "@/app/candidate/chat/page";
import JobsPage from "@/app/candidate/jobs/page";
import ProfilePage from "@/app/candidate/profile/page";
import RecruiterMessagesPage from "@/app/recruiter/messages/page";

type ApiState = { data: unknown; error: string; retry: () => void };

let displayName: string | null;
// What the hook useApi gives, and the only path that it knows.
let api: { path: string; state: ApiState };

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      uid: "u1",
      displayName,
      email: "account@example.com",
      getIdToken: async () => "t1",
    },
    loading: false,
  }),
}));

vi.mock("@/lib/hooks/use-api", () => ({
  useApi: (path: string) => {
    expect(path).toBe(api.path);
    return api.state;
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: () => {} }),
}));

// The real file needs the Firebase values of the environment.
vi.mock("@/utils/firebase/client", () => ({ app: {}, auth: {}, db: {} }));

type Page = { Page: ComponentType; path: string };

const profilePage: Page = { Page: ProfilePage, path: "/api/candidates/me" };
const jobsPage: Page = { Page: JobsPage, path: "/api/jobs" };
const applicationsPage: Page = {
  Page: ApplicationsPage,
  path: "/api/applications",
};
const candidateChat: Page = {
  Page: CandidateChatPage,
  path: "/api/chats?side=candidate",
};
const recruiterMessages: Page = {
  Page: RecruiterMessagesPage,
  path: "/api/chats?side=recruiter",
};

const NO_PROFILE = "You have no candidate profile yet.";
const NO_JOBS = "No matches found";
const NO_CONVERSATIONS = "You have no conversations yet.";
const NO_MESSAGES = "You have no messages yet.";

function show({ Page, path }: Page, state: Partial<ApiState>): string {
  api = {
    path,
    state: { data: undefined, error: "", retry: () => {}, ...state },
  };
  return renderToStaticMarkup(<Page />);
}

// The texts between the tags, so that `C` is not a part of another word.
const textsOf = (html: string) =>
  html
    .split(/<[^>]*>/)
    .map((text) => text.trim())
    .filter(Boolean);

// A text or an animation: the plan does not say how the jobs page shows it.
const showsLoading = (html: string) =>
  /loading/i.test(textsOf(html).join("\n")) ||
  /animate-(pulse|spin)/.test(html);

const chat = {
  id: "c1",
  company: "Acme",
  role: "Designer",
  initials: "AC",
  candidateName: "Ravi Mehta",
  status: "Active",
  messages: [
    {
      sender: "candidate",
      text: "I have a question.",
      time: "04:05 PM",
      created_at: "2026-01-01T10:35:00.000Z",
    },
    {
      sender: "ai",
      text: "Please ask it.",
      time: "04:06 PM",
      created_at: "2026-01-01T10:36:00.000Z",
    },
  ],
};

beforeEach(() => {
  // Not the name of a profile or a chat, so that a test can see the difference.
  displayName = "Login Name";
});

describe("/candidate/profile", () => {
  it("YB3_T5 shows the name and the title of the profile", () => {
    const html = show(profilePage, {
      data: {
        profile: {
          name: "Asha Rao",
          username: "asha",
          title: "Designer",
          skills: ["Figma"],
          languages: ["English"],
          employment_type: ["Full-time"],
          relocation: "Yes",
          initials: "AR",
        },
      },
    });

    expect(html).toContain("Asha Rao");
    expect(html).toContain("Designer");
  });

  it("YB3_T6 shows an old profile without languages, relocation and initials", () => {
    const html = show(profilePage, {
      data: { profile: { name: "Asha Rao", title: "Designer" } },
    });

    expect(html).toContain("No languages added yet");
    expect(html).toContain("Not willing to relocate");
    expect(textsOf(html)).toContain("AR");
  });

  it("YB3_T8 shows a message and a link to an account without a profile", () => {
    const html = show(profilePage, { data: { profile: null } });

    expect(html).toContain(NO_PROFILE);
    expect(html).toMatch(/<a [^>]*href="\/register\/candidate"/);
    expect(html).not.toContain("Open to Work");
  });
});

describe("the two chat pages", () => {
  it.each([
    ["/candidate/chat", candidateChat, "Acme"],
    ["/recruiter/messages", recruiterMessages, "Ravi Mehta"],
  ])(
    "YB3_T18 %s shows both messages and the other person",
    (_name, page, otherPerson) => {
      const html = show(page, { data: { chats: [chat] } });

      expect(html).toContain("I have a question.");
      expect(html).toContain("Please ask it.");
      expect(html).toContain(otherPerson);
    },
  );

  it.each([
    ["/candidate/chat", candidateChat, NO_CONVERSATIONS],
    ["/recruiter/messages", recruiterMessages, NO_MESSAGES],
  ])(
    "YB3_T37 %s shows its empty state and no loading text",
    (_name, page, emptyState) => {
      const html = show(page, { data: { chats: [] } });

      expect(html).toContain(emptyState);
      expect(showsLoading(html)).toBe(false);
    },
  );
});

describe("the initials at a message of the candidate", () => {
  const initialsFor = (name: string | null) => {
    displayName = name;
    return textsOf(
      show(candidateChat, {
        data: { chats: [{ ...chat, messages: [chat.messages[0]] }] },
      }),
    );
  };

  it("YB3_T44 are the initials of the account", () => {
    const texts = initialsFor("Asha Rao");

    expect(texts).toContain("AR");
    expect(texts).not.toContain("PK");
    expect(texts).not.toContain("Pavan Kumar");
  });

  it.each([null, "   "])(
    "YB3_T45 are C for the display name %j",
    (name) => {
      expect(initialsFor(name)).toContain("C");
    },
  );
});

describe("a page that waits for the backend", () => {
  it.each([
    ["/candidate/chat", candidateChat, { chats: [] }, NO_CONVERSATIONS],
    ["/recruiter/messages", recruiterMessages, { chats: [] }, NO_MESSAGES],
    ["/candidate/jobs", jobsPage, { jobs: [] }, NO_JOBS],
  ])(
    "YB3_T38 %s shows that it loads, and its empty state only after the answer",
    (_name, page, emptyAnswer, emptyState) => {
      const html = show(page, {});

      expect(showsLoading(html)).toBe(true);
      expect(html).not.toContain(emptyState);
      expect(show(page, { data: emptyAnswer })).toContain(emptyState);
    },
  );
});

describe("a page that gets an error", () => {
  const ERROR = "Cannot reach the server. Try again.";

  it.each([
    ["/candidate/profile", profilePage],
    ["/candidate/jobs", jobsPage],
    ["/candidate/applications", applicationsPage],
    ["/candidate/chat", candidateChat],
    ["/recruiter/messages", recruiterMessages],
  ])("YB3_T39 %s shows the error and the button Try again", (_name, page) => {
    const html = show(page, { error: ERROR });

    expect(html).toContain(ERROR);
    const buttons = html.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(buttons.flatMap(textsOf)).toContain("Try again");
    for (const empty of [
      NO_PROFILE,
      "Open to Work",
      NO_JOBS,
      NO_CONVERSATIONS,
      NO_MESSAGES,
    ]) {
      expect(html).not.toContain(empty);
    }
    expect(showsLoading(html)).toBe(false);
  });
});
