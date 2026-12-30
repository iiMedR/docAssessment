import { api, body } from "../../../../server/http";
import { currentUser } from "../../../../server/session";
import { read, update } from "../../../../server/documents";

export function GET(req: Request, context: RouteContext<"/api/documents/[id]">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id } = await context.params;
    return read(user.id, id);
  });
}

export function PATCH(req: Request, context: RouteContext<"/api/documents/[id]">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id } = await context.params;
    return update(user.id, id, await body(req, ["title", "content"]));
  });
}
