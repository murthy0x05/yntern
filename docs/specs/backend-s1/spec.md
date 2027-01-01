# The sign-in check, the roles, login and recruiter registration

This is slice 1 of [backend](../backend/spec.md). That file has the full spec.

How to check it: BEFORE THIS SLICE GOES LIVE: the developer adds the Firebase service account key as an environment variable. Then call GET /api/me without an ID token. You see 401. Register a new recruiter with the form. You see /recruiter, and the Firebase console shows `auth_user_id`, `name` and `company`. Register another recruiter with Google. The page asks for the company before the profile is stored. Do the same with an account that has no display name. The page also asks for the name. Register the same account again. You see /recruiter, and the first profile is unchanged. Sign in with an account without a recruiter profile and open /register/recruiter. You can get a profile, and Firebase shows no second account. Log in with a password, Google and GitHub. A recruiter always sees /recruiter, and a candidate sees /candidate. In the network tab, login and recruiter registration do not call Firestore. Candidate registration still works as before. Send a registration without `company` to POST /api/recruiters with a valid ID token. You see 400. Fill in the recruiter form, but do not send it. Stop the server, and send the form. You see an error, and Firebase shows the account. Start the server, and send the form again on the same page. The profile is stored, and Firebase shows no second account. Use a private browser window for each change of account.

Requirements:

- **BE_R1:** Yntern gets a backend.
- **BE_R3:** Yntern stays one Next.js app with one deployment.
- **BE_R6:** The work has four PRs, in the order of the slices.
- **BE_R7:** The app works after each merge. This applies to all four slices.
- **BE_R8:** The backend has a sign-in check that finds out who sends a request.
- **BE_R9:** The backend knows the roles of an account: candidate, recruiter or both.
- **BE_R10:** The login page uses the backend and does not use Firestore directly.
- **BE_R12:** Recruiter registration stores the profile through the backend and does not use Firestore directly.
- **BE_R20:** Firestore and Qdrant stay.
- **BE_R21:** The collections and the field names stay the same. The only new fields are the two owner fields of a chat (BE_R47).
- **BE_R22:** Firebase sign-in stays in the browser.
- **BE_R23:** The backend checks the ID token of each request with `firebase-admin`. Slice 2 removes `/api/candidates/upsert`, and slice 4 adds the check to `/api/search`.
- **BE_R24:** The backend runs on Vercel or a similar host. It reads the Firebase service account key from an environment variable, which the developer adds.
- **BE_R26:** If a recruiter registers with Google or GitHub, the page first asks for the company. Then the backend stores the recruiter profile. If the account has no display name, the page also asks for the name.
- **BE_R31:** Login with a password, Google or GitHub uses the same role check. A recruiter sees /recruiter after each type of login.
- **BE_R35:** No PR of this work changes `firestore.rules`.
- **BE_R36:** Short route files stay in `src/app/api`.
- **BE_R38:** If an account with a recruiter profile registers again as a recruiter, the first profile stays unchanged. The page opens /recruiter.
- **BE_R40:** If Firebase creates a recruiter account but the backend cannot store the profile, the person can try again on the same page. The page then uses the account that exists and stores the profile.
- **BE_R42:** The backend refuses a recruiter registration without a name or without a company. The form also requires `username`, but today nothing stores it. The backend does not check it.
- **BE_R45:** If a signed-in account without a recruiter profile opens /register/recruiter, it can get a recruiter profile there. The page uses that account and creates no second one.
- **BE_R60:** The Firebase service account key never goes into git.
- **BE_R61:** One account has at most one recruiter profile.
