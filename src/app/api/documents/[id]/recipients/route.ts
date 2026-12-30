import { api } from "../../../../../server/http";
import { currentUser } from "../../../../../server/session";
import { recipients } from "../../../../../server/sharing";

export function GET(req: Request, context: RouteContext<"/api/documents/[id]/recipients">) {
  return api(req, async () => {
    const user = await currentUser();
    const { id } = await context.params;
    return recipients(user.id, id);
  });
}
