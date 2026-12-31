import { describe, expect, it } from "vitest";
import { buildEmbeddingText } from "@/utils/qdrant/client";

describe("buildEmbeddingText", () => {
  it("joins the filled profile fields in order", () => {
    const text = buildEmbeddingText({
      name: "Asha",
      title: "Frontend Engineer",
      skills: ["React", "TypeScript"],
      relocation: "Yes",
      country: "India",
    });

    expect(text).toBe(
      "Asha | Frontend Engineer | Skills: React, TypeScript | Willing to relocate | India",
    );
  });

  it("leaves out empty fields", () => {
    expect(
      buildEmbeddingText({ name: "Asha", skills: [], relocation: "No" }),
    ).toBe("Asha");
  });
});
