/* eslint-disable @typescript-eslint/no-unused-vars */
export async function POST(
  request: Request,
  context: { params: Promise<{ chatId: string }> },
): Promise<Response> {
  throw new Error("not implemented");
}
