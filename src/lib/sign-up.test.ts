import { describe, expect, it, vi } from "vitest";
import { accountForSignUp, missingRecruiterFields } from "@/lib/sign-up";

const firebaseError = (code: string) =>
  Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe("missingRecruiterFields", () => {
  it("YB1_T30 asks only for the company if the account has a display name", () => {
    expect(missingRecruiterFields({ displayName: "Asha Rao" })).toEqual([
      "company",
    ]);
  });

  it.each([null, "   "])(
    "YB1_T31 asks for the name and the company if the display name is %j",
    (displayName) => {
      expect(missingRecruiterFields({ displayName })).toEqual([
        "name",
        "company",
      ]);
    },
  );
});

describe("accountForSignUp", () => {
  it("YB1_T35 uses the signed-in account and creates none", async () => {
    const signedIn = { uid: "u1" };
    const create = vi.fn(async () => ({ uid: "u2" }));
    const signIn = vi.fn(async () => ({ uid: "u3" }));

    const account = await accountForSignUp({
      currentUser: signedIn,
      create,
      signIn,
    });

    expect(account).toBe(signedIn);
    expect(create).not.toHaveBeenCalled();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("YB1_T40 uses the account of the first try for the second try", async () => {
    const create = vi
      .fn<() => Promise<{ uid: string }>>()
      .mockResolvedValueOnce({ uid: "u1" })
      .mockRejectedValue(firebaseError("auth/email-already-in-use"));
    const signIn = vi.fn(async () => ({ uid: "u3" }));

    const first = await accountForSignUp({ currentUser: null, create, signIn });
    // The backend fails here. Firebase keeps the new account signed in.
    const second = await accountForSignUp({
      currentUser: first,
      create,
      signIn,
    });

    expect(first).toEqual({ uid: "u1" });
    expect(second).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
    expect(signIn).not.toHaveBeenCalled();
  });

  it("YB1_T44 signs in if the email has an account and the password is correct", async () => {
    const existing = { uid: "u1" };
    const signIn = vi.fn(async () => existing);

    const account = await accountForSignUp({
      currentUser: null,
      create: () => Promise.reject(firebaseError("auth/email-already-in-use")),
      signIn,
    });

    expect(account).toBe(existing);
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  // Firebase uses one of these two codes for a wrong password. It depends on the settings of the project.
  it.each(["auth/wrong-password", "auth/invalid-credential"])(
    "YB1_T45 gives no account and tells the person to log in after %s",
    async (code) => {
      const result: unknown = await accountForSignUp({
        currentUser: null,
        create: () =>
          Promise.reject(firebaseError("auth/email-already-in-use")),
        signIn: () => Promise.reject(firebaseError(code)),
      }).catch((error: unknown) => error);

      expect(result).toBeInstanceOf(Error);
      const { message } = result as Error;
      expect(message).toMatch(/email/i);
      expect(message).toMatch(/account/i);
      expect(message).toMatch(/log ?in/i);
      expect(message).not.toContain("auth/");
    },
  );

  it("YB1_T46 passes on any other error and does not try to sign in", async () => {
    const weakPassword = firebaseError("auth/weak-password");
    const signIn = vi.fn(async () => ({ uid: "u1" }));

    await expect(
      accountForSignUp({
        currentUser: null,
        create: () => Promise.reject(weakPassword),
        signIn,
      }),
    ).rejects.toBe(weakPassword);
    expect(signIn).not.toHaveBeenCalled();
  });
});
