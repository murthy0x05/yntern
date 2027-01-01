export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// The other arguments are those of Next.js, for example the values in the path.
export function route<Args extends unknown[]>(
  handler: (request: Request, ...args: Args) => Promise<Response>,
): (request: Request, ...args: Args) => Promise<Response> {
  return async (request, ...args) => {
    try {
      return await handler(request, ...args);
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json(
          { error: error.message },
          { status: error.status },
        );
      }
      // Only the stack: the other fields of a Google error can contain credentials.
      console.error(
        "Request failed:",
        error instanceof Error ? error.stack : "unknown error",
      );
      return Response.json(
        { error: "Something went wrong. Try again." },
        { status: 500 },
      );
    }
  };
}
