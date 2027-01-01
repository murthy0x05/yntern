import { requireUser } from "@/server/auth";
import { addMessage, isSide } from "@/server/chats";
import { HttpError, route } from "@/server/http";

type Context = { params: Promise<{ chatId: string }> };

const isFilledIn = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

export const POST = route(async (request, { params }: Context) => {
  const { uid } = await requireUser(request);

  const body: { side?: unknown; text?: unknown; time?: unknown } | null =
    await request.json().catch(() => null);
  const side = body?.side;
  const text = body?.text;
  const time = body?.time;
  if (!isSide(side)) {
    throw new HttpError(400, "The side must be candidate or recruiter.");
  }
  if (!isFilledIn(text)) throw new HttpError(400, "Enter a message.");
  if (!isFilledIn(time)) throw new HttpError(400, "The time is missing.");

  const { chatId } = await params;
  const message = await addMessage(uid, chatId, { side, text, time });
  // The same answer for a chat of other people, so that nobody learns which chats exist.
  if (!message) throw new HttpError(404, "This chat does not exist.");
  return Response.json({ message }, { status: 201 });
});
