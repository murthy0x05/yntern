"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { auth } from "@/utils/firebase/client";
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut, GoogleAuthProvider, GithubAuthProvider, type User } from "firebase/auth";
import { callApi } from "@/lib/api";
import { missingCandidateFields, type CandidateFields, type RequiredCandidateField } from "@/lib/candidate-fields";
import { accountForSignUp, ExistingAccountError, signInErrorMessage } from "@/lib/sign-up";
import {
  AvailabilityField,
  BioField,
  CompanyField,
  CountryField,
  EducationField,
  EmploymentTypeField,
  ExperienceField,
  FieldRow,
  GithubField,
  LABEL_STYLE,
  LanguagesField,
  LinkedinField,
  NameField,
  ProfessionField,
  RelocationField,
  SkillsField,
  TextField,
  UsernameField,
  WorkPreferenceField,
} from "./form-fields";

// What the page shows. Only the last two views have a signed-in account.
type View =
  | { name: "checking" }
  | { name: "threeSteps" }
  | { name: "minimalForm"; user: User }
  | { name: "alreadyCandidate"; user: User };

const EMPTY_FIELDS: CandidateFields = {
  name: "",
  username: "",
  title: "",
  skills: [],
  bio: "",
  experience_level: "",
  work_preference: "",
  country: "",
  company: "",
  education: "",
  linkedin: "",
  github: "",
  languages: [],
  employment_type: [],
  availability: "",
  relocation: "No",
};

const FIELD_LABELS: Record<RequiredCandidateField, string> = {
  name: "Name",
  username: "Username",
  title: "Profession",
  skills: "Skills",
  experience_level: "Experience",
  work_preference: "Work Preference",
  country: "Country",
  employment_type: "Employment Type",
  availability: "Availability",
};

const STEP_2_FIELDS: RequiredCandidateField[] = [
  "title",
  "skills",
  "experience_level",
  "work_preference",
  "country",
];

const PRIMARY_BUTTON =
  "bg-black text-white font-[Inter] text-[11px] font-semibold tracking-[0.05em] rounded-full py-3 hover:opacity-80 transition-opacity duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50";
const BACK_BUTTON =
  "flex-1 bg-transparent border border-[#cfc4c5] text-[#4c4546] font-[Inter] text-[11px] font-semibold tracking-[0.05em] rounded-full py-3 hover:border-black hover:text-black transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50";
const SECONDARY_BUTTON =
  "w-full bg-transparent border border-[#cfc4c5] text-[#1b1b1b] font-[Inter] text-[11px] font-semibold rounded-full py-2.5 hover:border-black hover:bg-[#eeeeee] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50";

async function isCandidate(user: User): Promise<boolean> {
  try {
    const { roles } = await callApi<{ roles: string[] }>(user, "/api/me");
    return roles.includes("candidate");
  } catch {
    // The minimal form is safe here: the backend never adds a second profile.
    return false;
  }
}

// An account of GitHub can have no email.
const accountLabel = (user: User) => user.email || user.displayName || "your account";

const hasOptionalValue = (fields: CandidateFields) =>
  [fields.bio, fields.company, fields.education, fields.linkedin, fields.github].some(Boolean) ||
  fields.languages.length > 0 ||
  fields.relocation !== "No";

function ButtonIcon({ name }: { name: string }) {
  return (
    <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>
      {name}
    </span>
  );
}

function MoreDetails({ startsOpen, children }: { startsOpen: boolean; children: React.ReactNode }) {
  // Only the start value counts. If not, the section closes when the person empties a field.
  const [open, setOpen] = useState(startsOpen);

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={`${LABEL_STYLE} cursor-pointer`}>
        More details <span className="normal-case font-normal">(optional)</span>
      </summary>
      <div className="flex flex-col gap-5 w-full mt-5">{children}</div>
    </details>
  );
}

export default function CandidateRegisterPage() {
  const [fields, setFields] = useState<CandidateFields>(EMPTY_FIELDS);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [showLoginLink, setShowLoginLink] = useState(false);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<View>({ name: "checking" });
  // True while the page itself signs a person in. The listener below must not change the view then.
  const registering = useRef(false);
  const router = useRouter();

  const changeFields = (change: Partial<CandidateFields>) =>
    setFields((previous) => ({ ...previous, ...change }));

  const showMinimalForm = (user: User) => {
    const name = user.displayName;
    if (name?.trim()) setFields((previous) => ({ ...previous, name }));
    setView({ name: "minimalForm", user });
  };

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (registering.current) return;
      if (!user) {
        // The name and the password can be of the account that signed out.
        setFields((previous) => ({ ...previous, name: "" }));
        setPassword("");
        setStep(1);
        setView({ name: "threeSteps" });
        return;
      }
      setView({ name: "checking" });
      const candidate = await isCandidate(user);
      // The account can change during the request.
      if (registering.current || auth.currentUser?.uid !== user.uid) return;
      if (candidate) setView({ name: "alreadyCandidate", user });
      else showMinimalForm(user);
    });
  }, []);

  useEffect(() => {
    if (error && !showLoginLink) {
      const timer = setTimeout(() => setError(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, showLoginLink]);

  const showError = (message: string, withLoginLink = false) => {
    setError(message);
    setShowLoginLink(withLoginLink);
  };

  const startRegistering = () => {
    registering.current = true;
    setLoading(true);
    showError("");
  };

  const stopRegistering = (err: unknown) => {
    registering.current = false;
    setLoading(false);
    showError(signInErrorMessage(err, "Failed to register"), err instanceof ExistingAccountError);
  };

  const storeProfile = async (user: User) => {
    await callApi(user, "/api/candidates", { method: "POST", body: fields });
    router.push("/candidate");
  };

  // The backend refuses these values too, but the page checks them before Firebase creates an account.
  const refuseMissingFields = (): boolean => {
    const missing = missingCandidateFields(fields);
    if (missing.length === 0) return false;
    showError(`Please fill in: ${missing.map((field) => FIELD_LABELS[field]).join(", ")}`);
    return true;
  };

  const handleStep1Continue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.name.trim() || !fields.username.trim() || !email || !password) {
      showError("Please fill in all fields");
      return;
    }
    setStep(2);
  };

  const handleStep2Continue = (e: React.FormEvent) => {
    e.preventDefault();
    if (missingCandidateFields(fields).some((field) => STEP_2_FIELDS.includes(field))) {
      showError("Please fill in all required fields and add at least one skill");
      return;
    }
    setStep(3);
  };

  const handleStep3Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (refuseMissingFields()) return;
    startRegistering();

    let user: User | null = null;
    try {
      user = await accountForSignUp<User>({
        currentUser: auth.currentUser,
        create: async () => (await createUserWithEmailAndPassword(auth, email, password)).user,
        signIn: async () => (await signInWithEmailAndPassword(auth, email, password)).user,
      });
      await storeProfile(user);
    } catch (err) {
      // The account exists now. The minimal form keeps all fields and uses this account.
      if (user) setView({ name: "minimalForm", user });
      stopRegistering(err);
    }
  };

  const handleMinimalForm = async (e: React.FormEvent, user: User) => {
    e.preventDefault();
    if (refuseMissingFields()) return;
    startRegistering();

    try {
      await storeProfile(user);
    } catch (err) {
      stopRegistering(err);
    }
  };

  const handleOAuth = async (providerName: "google" | "github") => {
    startRegistering();

    try {
      const provider = providerName === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
      const { user } = await signInWithPopup(auth, provider);
      if (await isCandidate(user)) {
        router.push("/candidate");
        return;
      }
      showMinimalForm(user);
      registering.current = false;
      setLoading(false);
    } catch (err) {
      stopRegistering(err);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    showError("");

    try {
      // The listener then empties the name and the password, and shows step 1.
      await signOut(auth);
    } catch (err) {
      showError(signInErrorMessage(err, "Failed to sign out"));
    }
    setLoading(false);
  };

  const form = { values: fields, onChange: changeFields };
  const showsSteps = view.name === "threeSteps";

  let title = "Welcome candidate";
  let subtitle = "Begin your journey with Yntern.";
  if (view.name === "minimalForm" || (showsSteps && step === 2)) {
    title = "Build your profile";
    subtitle = "Tell us about your skills so recruiters can find you.";
  } else if (showsSteps && step === 3) {
    title = "Just a few more details";
    subtitle = "Help recruiters understand your preferences and availability.";
  }

  return (
    <div className="bg-[#f9f9f9] text-[#1b1b1b] font-[Inter] text-base antialiased h-screen overflow-hidden flex">
      {/* Floating Error Bar */}
      {error && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 bg-red-50 border border-red-200 text-red-600 pl-5 pr-3 py-2.5 rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.08)] text-sm font-[Inter] flex items-center gap-3 animate-in slide-in-from-top-4 fade-in duration-300">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span className="mr-2">
            {error}
            {showLoginLink && (
              <>
                {" "}
                <Link className="underline underline-offset-4 font-semibold" href="/login">
                  Login
                </Link>
              </>
            )}
          </span>
          <button 
            onClick={() => setError("")}
            className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-red-100 transition-colors cursor-pointer text-red-500"
            type="button"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Left Column: Video Container */}
      <div className="hidden md:block md:w-1/2 p-3 pr-0">
        <div className="w-full h-full relative overflow-hidden rounded-2xl">
          <video
            autoPlay
            className="w-full h-full object-cover absolute inset-0"
            loop
            muted
            playsInline
          >
            <source
              src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260419_065931_e3ca7b53-d32e-4ad5-81de-dc9d6fcfda6d.mp4"
              type="video/mp4"
            />
          </video>
          <div className="absolute inset-0 bg-black/10 mix-blend-overlay" />
        </div>
      </div>

      {/* Right Column: Registration Form */}
      <div className="flex-1 flex flex-col items-center px-6 overflow-y-auto relative">
        {/* my-auto and not justify-center: a long form must start at the top to scroll correctly. */}
        <div className="w-full max-w-md flex flex-col gap-4 py-8 my-auto">
          {/* Header */}
          <div className="mb-2">
            <div className="flex items-center justify-between mb-2">
              <h1
                className="italic text-black"
                style={{
                  fontFamily: "'Instrument Serif'",
                  fontSize: "36px",
                  lineHeight: "1.2",
                }}
              >
                {title}
              </h1>
              {showsSteps && (
                <span className="px-2.5 py-0.5 bg-[#eef2ff] text-[#6366f1] rounded-full font-[Inter] text-[11px] font-semibold whitespace-nowrap ml-3">
                  Step {step} of 3
                </span>
              )}
            </div>
            <p className="font-[Inter] text-sm text-[#4c4546] mt-1">{subtitle}</p>
          </div>

          {view.name === "checking" && (
            <p className="font-[Inter] text-sm text-[#4c4546]">
              Checking your account...
            </p>
          )}

          {/* A signed-in account with a candidate profile */}
          {view.name === "alreadyCandidate" && (
            <div className="flex flex-col gap-3 w-full">
              <p className="font-[Inter] text-sm text-[#4c4546]">
                <span className="font-semibold text-black">{accountLabel(view.user)}</span>{" "}
                already has a candidate profile.
              </p>
              <button
                className={`w-full mt-3 ${PRIMARY_BUTTON}`}
                type="button"
                disabled={loading}
                onClick={() => router.push("/candidate")}
              >
                Go to my page
                <ButtonIcon name="arrow_forward" />
              </button>
              <button
                className={SECONDARY_BUTTON}
                type="button"
                disabled={loading}
                onClick={handleSignOut}
              >
                Use another account
              </button>
            </div>
          )}

          {/* A signed-in account without a candidate profile */}
          {view.name === "minimalForm" && (
            <form
              className="flex flex-col gap-5 w-full"
              onSubmit={(e) => handleMinimalForm(e, view.user)}
            >
              <p className="font-[Inter] text-sm text-[#4c4546]">
                You are signed in as{" "}
                <span className="font-semibold text-black">{accountLabel(view.user)}</span>.
                Complete your candidate profile.
              </p>
              <FieldRow>
                <NameField {...form} label="Name *" />
                <UsernameField {...form} label="Username *" />
              </FieldRow>
              <FieldRow>
                <ProfessionField {...form} />
                <ExperienceField {...form} />
              </FieldRow>
              <SkillsField {...form} />
              <FieldRow>
                <WorkPreferenceField {...form} />
                <CountryField {...form} />
              </FieldRow>
              <EmploymentTypeField {...form} />
              <FieldRow>
                <AvailabilityField {...form} />
              </FieldRow>
              <MoreDetails startsOpen={hasOptionalValue(fields)}>
                <BioField {...form} />
                <FieldRow>
                  <CompanyField {...form} />
                  <EducationField {...form} />
                </FieldRow>
                <FieldRow>
                  <LinkedinField {...form} />
                  <GithubField {...form} />
                </FieldRow>
                <LanguagesField {...form} />
                <FieldRow>
                  <RelocationField {...form} />
                </FieldRow>
              </MoreDetails>
              <button className={`w-full mt-3 ${PRIMARY_BUTTON}`} type="submit" disabled={loading}>
                {loading ? "Saving..." : "Continue"}
                {!loading && <ButtonIcon name="arrow_forward" />}
              </button>
              <button
                className={SECONDARY_BUTTON}
                type="button"
                disabled={loading}
                onClick={handleSignOut}
              >
                Use another account
              </button>
            </form>
          )}

          {/* Step 1: Account Basics */}
          {showsSteps && step === 1 && (
            <>
              <form className="flex flex-col gap-5 w-full" onSubmit={handleStep1Continue}>
                <FieldRow>
                  <NameField {...form} />
                  <UsernameField {...form} />
                </FieldRow>
                <TextField
                  id="email"
                  label="Email Address"
                  placeholder="candidate@yntern.com"
                  type="email"
                  required
                  value={email}
                  onChange={setEmail}
                />
                <TextField
                  id="password"
                  label="Password"
                  placeholder="••••••••"
                  type="password"
                  required
                  value={password}
                  onChange={setPassword}
                />
                <button className={`w-full mt-3 ${PRIMARY_BUTTON}`} type="submit" disabled={loading}>
                  Continue
                  <ButtonIcon name="arrow_forward" />
                </button>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-4 w-full py-2">
                <div className="h-px bg-[#cfc4c5] flex-grow" />
                <span className="font-[Inter] text-[12px] font-semibold text-[#4c4546] uppercase">
                  Or
                </span>
                <div className="h-px bg-[#cfc4c5] flex-grow" />
              </div>

              {/* Social Logins */}
              <div className="flex flex-col gap-3 w-full">
                <button
                  className="w-full bg-transparent border border-[#cfc4c5] text-[#1b1b1b] font-[Inter] text-[11px] font-semibold rounded-full py-2.5 hover:border-black hover:bg-[#eeeeee] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  type="button"
                  disabled={loading}
                  onClick={() => handleOAuth("google")}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  Register with Google
                </button>
                <button
                  className="w-full bg-transparent border border-[#cfc4c5] text-[#1b1b1b] font-[Inter] text-[11px] font-semibold rounded-full py-2.5 hover:border-black hover:bg-[#eeeeee] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  type="button"
                  disabled={loading}
                  onClick={() => handleOAuth("github")}
                >
                  <svg aria-hidden="true" className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path
                      clipRule="evenodd"
                      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                      fillRule="evenodd"
                    />
                  </svg>
                  Register with GitHub
                </button>
              </div>
              <div className="mt-2 text-center">
                <p className="font-[Inter] text-sm text-[#4c4546]">
                  Already a member?{" "}
                  <Link
                    className="text-black hover:underline underline-offset-4 border-b border-transparent hover:border-black transition-all"
                    href="/login"
                  >
                    Login
                  </Link>
                </p>
              </div>
            </>
          )}

          {/* Step 2: Work & Skills */}
          {showsSteps && step === 2 && (
            <form className="flex flex-col gap-5 w-full" onSubmit={handleStep2Continue}>
              <FieldRow>
                <ProfessionField {...form} />
                <ExperienceField {...form} />
              </FieldRow>
              <SkillsField {...form} />
              <BioField {...form} />
              <FieldRow>
                <WorkPreferenceField {...form} />
                <CountryField {...form} />
              </FieldRow>
              <FieldRow>
                <CompanyField {...form} />
                <EducationField {...form} />
              </FieldRow>
              <div className="flex gap-3 mt-3">
                <button className={BACK_BUTTON} type="button" onClick={() => setStep(1)}>
                  <ButtonIcon name="arrow_back" />
                  Back
                </button>
                <button className={`flex-1 ${PRIMARY_BUTTON}`} type="submit">
                  Continue
                  <ButtonIcon name="arrow_forward" />
                </button>
              </div>
            </form>
          )}

          {/* Step 3: Links & Extras */}
          {showsSteps && step === 3 && (
            <form className="flex flex-col gap-5 w-full" onSubmit={handleStep3Submit}>
              <FieldRow>
                <LinkedinField {...form} />
                <GithubField {...form} />
              </FieldRow>
              <LanguagesField {...form} />
              <EmploymentTypeField {...form} />
              <FieldRow>
                <AvailabilityField {...form} />
                <RelocationField {...form} />
              </FieldRow>
              <div className="flex gap-3 mt-3">
                <button
                  className={BACK_BUTTON}
                  type="button"
                  disabled={loading}
                  onClick={() => setStep(2)}
                >
                  <ButtonIcon name="arrow_back" />
                  Back
                </button>
                <button
                  className={`flex-1 ${PRIMARY_BUTTON}`}
                  type="submit"
                  disabled={loading || fields.employment_type.length === 0 || !fields.availability}
                >
                  {loading ? "Creating Account..." : "Create Account"}
                  {!loading && <ButtonIcon name="check" />}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
