export async function accountForSignUp<U>(options: {
  currentUser: U | null;
  create: () => Promise<U>;
  signIn: () => Promise<U>;
}): Promise<U> {
  throw new Error("not implemented");
}

export function missingRecruiterFields(user: {
  displayName: string | null;
}): ("name" | "company")[] {
  throw new Error("not implemented");
}
