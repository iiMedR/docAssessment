import { api, body } from "../../../../../server/http";
import { currentUser } from "../../../../../server/session";
import { grants, grant } from "../../../../../server/sharing";

export function GET(req: Request, context: RouteContext<"/api/documents/[id]/shares">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id } = await context.params;
    return grants(user.id, id);
  });
}

export function POST(req: Request, context: RouteContext<"/api/documents/[id]/shares">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id } = await context.params;
    return grant(user.id, id, await body(req, ["userId", "role"]));
  }, 201);
}
