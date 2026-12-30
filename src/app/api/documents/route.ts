import { api, body } from "../../../server/http";
import { currentUser } from "../../../server/session";
import { list, create } from "../../../server/documents";

export function GET(req: Request) {
  return api(req, async () => {
    const user = await currentUser();
    return list(user.id);
  });
}

export function POST(req: Request) {
  return api(req, async () => {
    const user = await currentUser();
    return create(user.id, await body(req, ["title"], true));
  }, 201);
}
