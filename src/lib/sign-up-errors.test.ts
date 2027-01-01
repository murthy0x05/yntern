import { describe, expect, it } from "vitest";
import { accountForSignUp, ExistingAccountError } from "@/lib/sign-up";

const firebaseError = (code: string) =>
  Object.assign(new Error(`Firebase: Error (${code}).`), { code });

// The email has an account, so Firebase refuses to create one. Then the sign-in fails.
const signUpError = (signInError: Error): Promise<unknown> =>
  accountForSignUp<unknown>({
    currentUser: null,
    create: () => Promise.reject(firebaseError("auth/email-already-in-use")),
    signIn: () => Promise.reject(signInError),
  }).then(
    () => expect.unreachable("The sign-up must fail."),
    (error: unknown) => error,
  );

describe("accountForSignUp if the email has an account and the sign-in fails", () => {
  it.each(["auth/wrong-password", "auth/invalid-credential"])(
    "YB2_T52 says that the account exists after %s",
    async (code) => {
      const error = await signUpError(firebaseError(code));

      expect(error).toBeInstanceOf(ExistingAccountError);
      expect((error as Error).message).toBe(
        "This email already has an account. Log in with its password, or with Google or GitHub, and then open this page again.",
      );
    },
  );

  it.each([
    ["auth/network-request-failed", firebaseError("auth/network-request-failed")],
    ["an error without a code", new Error("The connection stopped.")],
  ])("YB2_T53 passes on the same error after %s", async (_name, signInError) => {
    const error = await signUpError(signInError);

    expect(error).not.toBeInstanceOf(ExistingAccountError);
    expect(error).toBe(signInError);
  });

  it.each(["auth/user-disabled", "auth/too-many-requests"])(
    "YB2_T54 passes on the same error after %s",
    async (code) => {
      const signInError = firebaseError(code);

      const error = await signUpError(signInError);

      expect(error).not.toBeInstanceOf(ExistingAccountError);
      expect(error).toBe(signInError);
    },
  );
});
