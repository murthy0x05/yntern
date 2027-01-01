import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { listJobs } from "@/server/jobs";

export const GET = route(async (request) => {
  await requireUser(request);
  return Response.json({ jobs: await listJobs() });
});
