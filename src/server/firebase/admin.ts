import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

// Starts at the first request and not at import, so that the build and the tests need no key.
function adminApp(): App {
  const [app] = getApps();
  if (app) return app;

  const key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!key) throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not set.");

  let credential;
  try {
    credential = cert(JSON.parse(key));
  } catch {
    // The original error can contain a part of the key. Do not pass it on.
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not a valid key.");
  }
  return initializeApp({ credential });
}

export function adminAuth(): Auth {
  return getAuth(adminApp());
}

export function adminDb(): Firestore {
  return getFirestore(adminApp());
}
