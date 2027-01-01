# The profile, jobs, applications and chats

This is slice 3 of [backend](../backend/spec.md). That file has the full spec.

How to check it: BEFORE THIS SLICE GOES LIVE: the developer adds `candidate_user_id` and `recruiter_user_id` to each existing chat. A chat without them is visible to nobody. Then log in as the candidate of a chat. Open /candidate/profile, /candidate/jobs and /candidate/applications. You see the same data in the same order as today. Open /candidate/chat. You see only your own chats. Send a message and load the page again. The message is there, on the candidate side. Log in as the recruiter of that chat and answer on /recruiter/messages. The answer is on the recruiter side. Log in with an account without chats. Both chat pages show an empty state. Send a message to a chat of other people through the API. The backend refuses it. Open a private browser window, and open any candidate or recruiter page. You see a message and a link to /login. In the network tab, no page calls Firestore. Call GET /api/jobs, /api/applications and /api/chats without an ID token. You see 401. Remove the two fields from a test chat. Nobody sees it. Use a private browser window for each change of account.

Requirements:

- **BE_R13:** The candidate profile page reads the profile of the signed-in account through the backend.
- **BE_R14:** The jobs page reads its data through the backend.
- **BE_R15:** The applications page reads its data through the backend.
- **BE_R16:** The candidate chat page and the recruiter messages page read the chats through the backend.
- **BE_R17:** The candidate chat page and the recruiter messages page send messages through the backend.
- **BE_R25:** If a person is not signed in, all candidate and recruiter pages show a message and a link to /login.
- **BE_R28:** Each signed-in person sees all applications, as today. A guest sees none.
- **BE_R29:** Each person sees only their own chats.
- **BE_R46:** Only a signed-in person can read the jobs.
- **BE_R47:** The fields `candidate_user_id` and `recruiter_user_id` hold the two people of a chat. Each field has a Firebase account id.
- **BE_R48:** The developer adds the two fields to the existing chats before the chats slice goes live.
- **BE_R49:** A chat without the two fields is visible to nobody.
- **BE_R50:** Only the two people of a chat can send messages in it.
- **BE_R51:** The candidate of a chat sends as the candidate, and the recruiter of the chat sends as the recruiter. The stored `sender` stays `candidate` or `ai`, and the `time` text stays in the local time of the person.
- **BE_R52:** If an account has no chats, the candidate chat page and the recruiter messages page show an empty state. They do not show "Loading..." with no end.
