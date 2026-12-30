import { api, body } from "../../../../../../server/http";
import { currentUser } from "../../../../../../server/session";
import { changeGrant } from "../../../../../../server/sharing";

export function PATCH(req: Request, context: RouteContext<"/api/documents/[id]/shares/[userId]">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id, userId } = await context.params;
    return changeGrant(user.id, id, userId, await body(req, ["role"]));
  });
}

export function DELETE(req: Request, context: RouteContext<"/api/documents/[id]/shares/[userId]">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id, userId } = await context.params;
    return changeGrant(user.id, id, userId);
  });
}
