import { api } from "../../../../server/http";
import { currentUser } from "../../../../server/session";
import { create } from "../../../../server/documents";
import { importText } from "../../../../server/content";

export function POST(req: Request) {
  return api(req, async () => {
    const user = await currentUser();
    return create(user.id, await importText(req));
  }, 201);
}
