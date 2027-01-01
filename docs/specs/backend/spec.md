# Build a backend and isolate it from the frontend

## The request

We need to build a backend for it first, and then let's have frontend and backend isolated.

## Today

- Yntern is one Next.js app for candidates and recruiters.
- The pages for login, registration, profile, jobs, applications and chats use Firestore directly from the browser.
- Only `/api/search` and `/api/candidates/upsert` are server code. Neither checks who sends the request.
- `firestore.rules` allows all reads and writes to everyone.

## Decided by the developer

- Keep one Next.js app and one deployment. The server code is in its own folder, and a test keeps the two sides apart.
- Split the work into four PRs, in this order. The app must work after each merge.
  1. The sign-in check, the roles, login and recruiter registration.
  2. Candidate registration and the search index.
  3. The profile, jobs, applications and chats.
  4. The search, the test that keeps the two sides apart, and the Qdrant scripts.

## Also decided

- Keep Firestore and Qdrant, with the same collections and field names. The only new fields are `candidate_user_id` and `recruiter_user_id` on a chat.
- Keep Firebase sign-in in the browser. The backend checks the ID token of each request with `firebase-admin`.

## Answers of the developer

- The app runs on Vercel or a similar host. The developer adds a Firebase service account key as an environment variable. The key never goes into git.
- Without sign-in, all candidate and recruiter pages show a message and a link to /login.
- All recruiter pages show a message and a link to /register/recruiter to a signed-in account without a recruiter profile.
- When a recruiter registers with Google or GitHub, the page asks for the company first. If the account has no display name, the page also asks for the name. Then the backend stores the profile.
- The backend checks the same required fields as the form today, but not the `username` of a recruiter, because nothing stores it. `name` and `username` are also required for a candidate who uses Google or GitHub. After that sign-in, the page shows a minimal form with the nine required fields of a candidate. This replaces BE_R44, the exception in BE_R43, and the check of slice 2 that leaves `username` empty.
- If the backend cannot store a profile, a new try on the same page uses the account that exists.
- A signed-in account without a recruiter profile can get one on /register/recruiter. The page creates no second account.
- One account has at most one profile for each role. A second registration keeps the first profile, changes nothing, and opens the home page. A candidate can name several job roles in the text field `title`.
- Each signed-in person can read all applications. A later job adds owners.
- Only the two people of a chat can read it and send in it, each as their own side. The fields `candidate_user_id` and `recruiter_user_id` hold their Firebase account ids. The developer adds them to the existing chats before PR 3 goes live. A chat without them is visible to nobody.
- An account without chats sees an empty state on both chat pages.
- Only accounts with a recruiter profile can search the candidates.
- Each type of login uses the same role check. A recruiter sees /recruiter.
- PR 2 removes the public endpoint `/api/candidates/upsert`. The backend updates the search index when it stores a candidate. If that update fails, the registration still succeeds. Every new candidate has a name, so the backend adds every new candidate to the index. This replaces the last sentence of BE_R39.
- The three Qdrant scripts read `QDRANT_URL` and `QDRANT_API_KEY` from the environment. `sync_qdrant.mjs` reads Firestore with `firebase-admin`. `check_firebase.mjs` stays as it is.
- Short route files stay in `src/app/api`. All other server code is in `src/server`. The test treats both as server code.

## Outside this work

- A person replaces the Qdrant key that is in git.
- A person closes `firestore.rules` after the last PR is live. Code Foundry cannot change that file.
