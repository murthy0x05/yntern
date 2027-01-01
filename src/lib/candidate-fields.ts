export type CandidateFields = {
  name: string;
  username: string;
  title: string;
  bio: string;
  experience_level: string;
  work_preference: string;
  country: string;
  company: string;
  education: string;
  linkedin: string;
  github: string;
  availability: string;
  relocation: string;
  skills: string[];
  languages: string[];
  employment_type: string[];
};

const REQUIRED_FIELDS = [
  "name",
  "username",
  "title",
  "skills",
  "experience_level",
  "work_preference",
  "country",
  "employment_type",
  "availability",
] as const satisfies (keyof CandidateFields)[];

export type RequiredCandidateField = (typeof REQUIRED_FIELDS)[number];

function isEmpty(value: unknown): boolean {
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return value === undefined || value === null;
}

// The page and the backend both use this, so that their rules are the same.
export function missingCandidateFields(
  fields: Record<string, unknown>,
): RequiredCandidateField[] {
  return REQUIRED_FIELDS.filter((field) => isEmpty(fields[field]));
}

export function candidateInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}
