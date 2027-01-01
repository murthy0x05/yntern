export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function callApi<T>(
  user: { getIdToken(): Promise<string> },
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${await user.getIdToken()}`,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method,
      headers,
      body: JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Try again.");
  }

  // The answer is not JSON if it does not come from our code, for example an error page of the host.
  const answer = await response.json().catch(() => null);
  if (!response.ok || answer === null) {
    throw new ApiError(
      response.status,
      typeof answer?.error === "string"
        ? answer.error
        : "Something went wrong. Try again.",
    );
  }
  return answer as T;
}
