import { describe, expect, it } from "vitest";
import { missingCandidateFields } from "@/lib/candidate-fields";

describe("missingCandidateFields", () => {
  it("YB2_T13 gives the name and the title if only these two are empty", () => {
    expect(
      missingCandidateFields({
        name: "",
        username: "asha",
        title: "",
        skills: ["React"],
        experience_level: "3–5 years",
        work_preference: "Remote",
        country: "India",
        employment_type: ["Full-time"],
        availability: "Immediately",
      }),
    ).toEqual(["name", "title"]);
  });
});
