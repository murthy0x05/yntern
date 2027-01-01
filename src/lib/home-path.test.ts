import { describe, expect, it } from "vitest";
import { homePath } from "@/lib/home-path";

describe("homePath", () => {
  it.each([[["recruiter"]], [["candidate", "recruiter"]]])(
    "YB1_T17 opens /recruiter for the roles %j",
    (roles) => {
      expect(homePath(roles)).toBe("/recruiter");
    },
  );

  it.each([[["candidate"]], [[]]])(
    "YB1_T18 opens /candidate for the roles %j",
    (roles) => {
      expect(homePath(roles)).toBe("/candidate");
    },
  );
});
