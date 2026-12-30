import { db } from "../../../server/db";
import { api } from "../../../server/http";
import { seeded } from "../../../server/session";

export const GET = (req: Request) => api(req, () => db.user.findMany({
  where: seeded, select: { name: true, email: true }, orderBy: { name: "asc" },
}));
