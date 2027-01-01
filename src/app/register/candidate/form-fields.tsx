import type { CandidateFields } from "@/lib/candidate-fields";
import { CountrySelect } from "./country-select";
import { SkillTagInput } from "./skill-tag-input";

// The three steps and the minimal form use the same components and the same values.

const EXPERIENCE_LEVELS = [
  "Student / Fresher",
  "1–2 years",
  "3–5 years",
  "5–10 years",
  "10+ years",
];

const WORK_PREFERENCES = ["Remote", "On-site", "Hybrid", "Open to all"];
const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"];
const AVAILABILITY_OPTIONS = ["Immediately", "In 2 weeks", "In 1 month", "Open to offers"];

const INPUT_STYLE =
  "w-full bg-transparent border-0 border-b border-[#cfc4c5] px-0 py-1.5 font-[Inter] text-sm text-[#1b1b1b] placeholder:text-[#7e7576] focus:ring-0 focus:border-black transition-colors outline-none";
const SELECT_STYLE =
  "w-full bg-transparent border-0 border-b border-[#cfc4c5] px-0 py-1.5 font-[Inter] text-sm text-[#1b1b1b] focus:ring-0 focus:border-black transition-colors outline-none cursor-pointer";
export const LABEL_STYLE =
  "font-[Inter] text-[12px] font-semibold tracking-[0.05em] text-[#4c4546] uppercase";

type FormProps = {
  values: CandidateFields;
  onChange: (change: Partial<CandidateFields>) => void;
};

const optional = <span className="normal-case font-normal">(optional)</span>;

export function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-row gap-5 w-full">{children}</div>;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: "text" | "email" | "password";
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <label className={LABEL_STYLE} htmlFor={id}>
        {label}
      </label>
      <input
        className={INPUT_STYLE}
        id={id}
        name={id}
        placeholder={placeholder}
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  // With a placeholder, the person must select an option.
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <label className={LABEL_STYLE} htmlFor={id}>
        {label}
      </label>
      <select
        className={SELECT_STYLE}
        id={id}
        required={placeholder !== undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder !== undefined && (
          <option disabled value="">{placeholder}</option>
        )}
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

export function NameField({ values, onChange, label = "Name" }: FormProps & { label?: string }) {
  return (
    <TextField
      id="name"
      label={label}
      placeholder="e.g. Pavan Kumar"
      required
      value={values.name}
      onChange={(name) => onChange({ name })}
    />
  );
}

export function UsernameField({ values, onChange, label = "Username" }: FormProps & { label?: string }) {
  return (
    <TextField
      id="username"
      label={label}
      placeholder="e.g. pavankumar"
      required
      value={values.username}
      onChange={(username) => onChange({ username })}
    />
  );
}

export function ProfessionField({ values, onChange }: FormProps) {
  return (
    <TextField
      id="profession"
      label="Profession *"
      placeholder="e.g. Full-Stack Developer"
      required
      value={values.title}
      onChange={(title) => onChange({ title })}
    />
  );
}

export function ExperienceField({ values, onChange }: FormProps) {
  return (
    <SelectField
      id="experience"
      label="Experience *"
      placeholder="Select level"
      options={EXPERIENCE_LEVELS}
      value={values.experience_level}
      onChange={(experience_level) => onChange({ experience_level })}
    />
  );
}

export function SkillsField({ values, onChange }: FormProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_STYLE}>Skills *</label>
      <SkillTagInput skills={values.skills} onChange={(skills) => onChange({ skills })} />
    </div>
  );
}

export function BioField({ values, onChange }: FormProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_STYLE} htmlFor="bio">
        Bio / Summary {optional}
      </label>
      <textarea
        className={`${INPUT_STYLE} resize-none`}
        id="bio"
        name="bio"
        placeholder="Tell recruiters about yourself in a few sentences..."
        rows={2}
        maxLength={300}
        value={values.bio}
        onChange={(e) => onChange({ bio: e.target.value })}
      />
      {values.bio.length > 0 && (
        <p className="font-[Inter] text-[10px] text-[#848484] text-right">
          {values.bio.length}/300
        </p>
      )}
    </div>
  );
}

export function WorkPreferenceField({ values, onChange }: FormProps) {
  return (
    <SelectField
      id="work_preference"
      label="Work Preference *"
      placeholder="Select preference"
      options={WORK_PREFERENCES}
      value={values.work_preference}
      onChange={(work_preference) => onChange({ work_preference })}
    />
  );
}

export function CountryField({ values, onChange }: FormProps) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <label className={LABEL_STYLE} htmlFor="country">
        Country *
      </label>
      <CountrySelect value={values.country} onChange={(country) => onChange({ country })} />
    </div>
  );
}

export function CompanyField({ values, onChange }: FormProps) {
  return (
    <TextField
      id="company"
      label={<>Current Company {optional}</>}
      placeholder="e.g. Google, Freelance"
      value={values.company}
      onChange={(company) => onChange({ company })}
    />
  );
}

export function EducationField({ values, onChange }: FormProps) {
  return (
    <TextField
      id="education"
      label={<>Education {optional}</>}
      placeholder="e.g. B.Tech in CS"
      value={values.education}
      onChange={(education) => onChange({ education })}
    />
  );
}

export function LinkedinField({ values, onChange }: FormProps) {
  return (
    <TextField
      id="linkedin"
      label={<>LinkedIn {optional}</>}
      placeholder="linkedin.com/in/username"
      value={values.linkedin}
      onChange={(linkedin) => onChange({ linkedin })}
    />
  );
}

export function GithubField({ values, onChange }: FormProps) {
  return (
    <TextField
      id="github"
      label={<>GitHub/Portfolio {optional}</>}
      placeholder="github.com/username"
      value={values.github}
      onChange={(github) => onChange({ github })}
    />
  );
}

export function LanguagesField({ values, onChange }: FormProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_STYLE}>Languages Spoken {optional}</label>
      <SkillTagInput
        skills={values.languages}
        onChange={(languages) => onChange({ languages })}
        maxSkills={5}
      />
    </div>
  );
}

export function EmploymentTypeField({ values, onChange }: FormProps) {
  const selected = values.employment_type;
  const toggle = (type: string) =>
    onChange({
      employment_type: selected.includes(type)
        ? selected.filter((t) => t !== type)
        : [...selected, type],
    });

  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_STYLE}>Employment Type *</label>
      <div className="flex flex-wrap gap-2 mt-1">
        {EMPLOYMENT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => toggle(type)}
            className={`px-3 py-1.5 rounded-full font-[Inter] text-[12px] font-medium border transition-colors cursor-pointer ${
              selected.includes(type)
                ? "bg-[#eef2ff] border-[#6366f1] text-[#4338ca]"
                : "bg-white border-[#cfc4c5] text-[#4c4546] hover:border-[#6366f1]"
            }`}
          >
            {type}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AvailabilityField({ values, onChange }: FormProps) {
  return (
    <SelectField
      id="availability"
      label="Availability *"
      placeholder="Select availability"
      options={AVAILABILITY_OPTIONS}
      value={values.availability}
      onChange={(availability) => onChange({ availability })}
    />
  );
}

export function RelocationField({ values, onChange }: FormProps) {
  return (
    <SelectField
      id="relocation"
      label="Willing to Relocate?"
      options={["No", "Yes"]}
      value={values.relocation}
      onChange={(relocation) => onChange({ relocation })}
    />
  );
}
