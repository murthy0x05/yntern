import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { getCandidate } from "@/server/profiles";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);
  return Response.json({ profile: await getCandidate(uid) });
});
