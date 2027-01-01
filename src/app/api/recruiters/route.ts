import { requireUser } from "@/server/auth";
import { HttpError, route } from "@/server/http";
import { createRecruiter } from "@/server/profiles";

const isFilledIn = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);

  const body: { name?: unknown; company?: unknown } | null = await request
    .json()
    .catch(() => null);
  const name = body?.name;
  const company = body?.company;
  if (!isFilledIn(name)) throw new HttpError(400, "Enter your name.");
  if (!isFilledIn(company)) throw new HttpError(400, "Enter your company.");

  const { created } = await createRecruiter(uid, { name, company });
  return Response.json({ created }, { status: created ? 201 : 200 });
});
