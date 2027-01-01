export class ApiError extends Error {
  readonly status!: number;

  constructor(status: number, message: string) {
    super(message);
    throw new Error("not implemented");
  }
}

export async function callApi<T>(
  user: { getIdToken(): Promise<string> },
  path: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  throw new Error("not implemented");
}
