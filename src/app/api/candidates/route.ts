import {
  missingCandidateFields,
  type CandidateFields,
} from "@/lib/candidate-fields";
import { requireUser } from "@/server/auth";
import { indexCandidate } from "@/server/candidate-index";
import { HttpError, route } from "@/server/http";
import { createCandidate } from "@/server/profiles";

type Body = Record<string, unknown>;

function text(body: Body, field: keyof CandidateFields): string {
  const value = body[field] ?? "";
  if (typeof value !== "string") {
    throw new HttpError(400, `The field ${field} must be a text.`);
  }
  return value;
}

function list(body: Body, field: keyof CandidateFields): string[] {
  const value = body[field] ?? [];
  if (
    !Array.isArray(value) ||
    !value.every((entry) => typeof entry === "string")
  ) {
    throw new HttpError(400, `The field ${field} must be a list of texts.`);
  }
  return value;
}

// Takes only the known fields, so that the body cannot add another one.
function candidateFields(body: Body): CandidateFields {
  const missing = missingCandidateFields(body);
  if (missing.length > 0) {
    throw new HttpError(400, `Fill in these fields: ${missing.join(", ")}.`);
  }
  return {
    name: text(body, "name"),
    username: text(body, "username"),
    title: text(body, "title"),
    skills: list(body, "skills"),
    bio: text(body, "bio"),
    experience_level: text(body, "experience_level"),
    work_preference: text(body, "work_preference"),
    country: text(body, "country"),
    company: text(body, "company"),
    education: text(body, "education"),
    linkedin: text(body, "linkedin"),
    github: text(body, "github"),
    languages: list(body, "languages"),
    employment_type: list(body, "employment_type"),
    availability: text(body, "availability"),
    relocation: text(body, "relocation") || "No",
  };
}

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);

  const body: Body | null = await request.json().catch(() => null);
  const fields = candidateFields(body ?? {});

  const { created } = await createCandidate(uid, fields);
  // The id of a new document is the account id.
  if (created) await indexCandidate(uid, fields);
  return Response.json({ created }, { status: created ? 201 : 200 });
});
