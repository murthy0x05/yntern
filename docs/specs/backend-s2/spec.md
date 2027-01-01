# Candidate registration and the search index

This is slice 2 of [backend](../backend/spec.md). That file has the full spec.

How to check it: Register a new candidate with the form. You see /candidate. The Firebase console shows the profile with the same fields as today. Search for the candidate on /recruiter/discover. The candidate is in the results. Register a candidate with Google and leave `username` empty. The registration works. Register the same account again with a different profession. You see /candidate, and the first profile is unchanged. Send a registration without `skills` to POST /api/candidates with a valid ID token. You see 400, and nothing is stored. Call POST /api/candidates/upsert. You see 404. In the network tab, the registration page does not call Firestore. Fill in the form, but do not send it. Stop the server, and send the form. You see an error, and Firebase shows the account. Start the server, and send the form again on the same page. The profile is stored, and Firebase shows no second account. Use a wrong `QDRANT_API_KEY` in `.env`, and register a candidate. The registration still works.

Requirements:

- **BE_R11:** Candidate registration stores the profile through the backend and does not use Firestore directly.
- **BE_R27:** If an account with a candidate profile registers again as a candidate, the first profile stays unchanged. The page opens /candidate.
- **BE_R32:** The endpoint `/api/candidates/upsert` is removed.
- **BE_R39:** The backend updates the search index when it stores a candidate. As today, a candidate without a name is stored, but is not in the search index.
- **BE_R41:** If Firebase creates a candidate account but the backend cannot store the profile, the person can try again on the same page. The page then uses the account that exists and stores the profile.
- **BE_R43:** The backend refuses a candidate registration if a field that the form requires today is empty. These fields are `name`, `username`, `title`, `skills`, `experience_level`, `work_preference`, `country`, `employment_type` and `availability`. BE_R44 gives the exception.
- **BE_R44:** If a candidate uses Google or GitHub, `name` and `username` can be empty.
- **BE_R56:** One account has at most one candidate profile.
- **BE_R57:** The `title` field of a candidate profile stays free text. A candidate can name several job roles in it.
- **BE_R62:** If the update of the search index fails, the candidate registration still succeeds, as today.
