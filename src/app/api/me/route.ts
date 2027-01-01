import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { getRoles } from "@/server/profiles";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);
  return Response.json({ uid, roles: await getRoles(uid) });
});
