import { listApplications } from "@/server/applications";
import { requireUser } from "@/server/auth";
import { route } from "@/server/http";

export const GET = route(async (request) => {
  await requireUser(request);
  return Response.json({ applications: await listApplications() });
});
