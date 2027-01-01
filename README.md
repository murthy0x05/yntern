This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment variables

Copy `.env.example` to `.env` and fill in the values. Git ignores `.env`.

The backend needs a Firebase service account key in `FIREBASE_SERVICE_ACCOUNT_KEY`. Without it, nobody can log in or register.

1. Open the [Firebase console](https://console.firebase.google.com) and select the project that `NEXT_PUBLIC_FIREBASE_PROJECT_ID` names. The key must be of the same project. If not, the backend refuses each login with 401, and the server log shows `ID token refused:` with the reason.
2. Open **Project settings** > **Service accounts** and select **Generate new private key**. Firebase downloads a JSON file.
3. Put the full text of the file in `.env`, with single quotes around it:

   ```bash
   FIREBASE_SERVICE_ACCOUNT_KEY='<the full text of the JSON file>'
   ```

4. In Vercel, open **Settings** > **Environment Variables** and add the same variable. Paste the JSON text without the single quotes. Do this before you deploy.
5. Delete the downloaded file. Never commit it or the key: the key gives full access to the Firebase project.

The backend needs `QDRANT_URL` and `QDRANT_API_KEY` to add each new candidate to the search index. If Qdrant fails or does not answer in 5 seconds, the registration still succeeds, and the server log shows `Search index update failed:`. That candidate is not in the search until a person runs `node sync_qdrant.mjs`.

`firebase-admin` stays on version 13. Version 14 loads an ES module with `require()`, which [fails on Vercel](https://github.com/firebase/firebase-admin-node/issues/3181).

## Add a chat by hand

The app shows chats, but it has no function that creates one. A person adds a chat in the [Firebase console](https://console.firebase.google.com). You need two accounts: one for the candidate and one for the recruiter.

1. Open **Authentication** > **Users** and copy the **User UID** of each of the two accounts.
2. Open **Firestore Database** and add a document to the collection `chats`. If the collection does not exist, select **Start collection** first. The document id can be any text without `/`, for example `test-1`.
3. Add these fields. All of them have the type **string**.

   | Field | Value |
   | --- | --- |
   | `candidate_user_id` | The User UID of the candidate |
   | `recruiter_user_id` | The User UID of the recruiter |
   | `company` | The company that the candidate sees, for example `Acme` |
   | `role` | The job, for example `Designer` |
   | `initials` | The initials of the company, for example `AC` |
   | `candidateName` | The name that the recruiter sees, for example `Asha Rao` |
   | `status` | `Awaiting Review` shows the chat as unread to the recruiter. Each other value shows nothing. |

4. Optional: to start with a message, add the subcollection `messages` to the document. Each message has these fields, also with the type **string**. Without `created_at`, the chat does not show the message.

   | Field | Value |
   | --- | --- |
   | `sender` | `candidate` for the candidate, or `ai` for the recruiter |
   | `text` | The message |
   | `time` | The time that the chat shows, for example `04:05 PM` |
   | `created_at` | The time in UTC in this format: `2027-01-01T10:35:00.000Z`. It sets the order of the messages. |

The candidate sees the chat on `/candidate/chat`, and the recruiter sees it on `/recruiter/messages`. Load an open page again to see a new chat. If one of the two account ids is missing or empty, nobody sees the chat. Check the ids with care: the backend cannot find a wrong id, and a wrong id shows the chat to the wrong person.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
