import { requireUser } from "@/server/auth";
import { isSide, listChats } from "@/server/chats";
import { HttpError, route } from "@/server/http";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);

  const side = new URL(request.url).searchParams.get("side");
  if (!isSide(side)) {
    throw new HttpError(400, "The side must be candidate or recruiter.");
  }
  return Response.json({ chats: await listChats(uid, side) });
});
