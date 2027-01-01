export class HttpError extends Error {
  readonly status!: number;

  constructor(status: number, message: string) {
    super(message);
    throw new Error("not implemented");
  }
}

export function route(
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  throw new Error("not implemented");
}
