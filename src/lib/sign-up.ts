// The email has an account, but the password of the form does not open it.
export class ExistingAccountError extends Error {
  constructor() {
    super(
      "This email already has an account. Log in with its password, or with Google or GitHub, and then open this page again.",
    );
  }
}

function errorCode(error: unknown): unknown {
  return (error as { code?: unknown } | null)?.code;
}

export async function accountForSignUp<U>({
  currentUser,
  create,
  signIn,
}: {
  currentUser: U | null;
  create: () => Promise<U>;
  signIn: () => Promise<U>;
}): Promise<U> {
  if (currentUser) return currentUser;
  try {
    return await create();
  } catch (error) {
    if (errorCode(error) !== "auth/email-already-in-use") throw error;
  }
  try {
    return await signIn();
  } catch (error) {
    // Firebase uses one of these two codes for a wrong password. It depends on the settings of the project.
    const code = errorCode(error);
    if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
      throw new ExistingAccountError();
    }
    throw error;
  }
}

export function missingRecruiterFields(user: {
  displayName: string | null;
}): ("name" | "company")[] {
  return user.displayName?.trim() ? ["company"] : ["name", "company"];
}

// Gives an empty text if the person closed the popup, because that is not an error.
export function signInErrorMessage(error: unknown, fallback: string): string {
  const code = errorCode(error);
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  ) {
    return "";
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
