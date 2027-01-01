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

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function missingCandidateFields(fields: Record<string, unknown>): string[] {
  throw new Error("not implemented");
}
