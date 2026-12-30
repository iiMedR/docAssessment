import { api, body } from "../../../server/http";
import { currentUser, selectDemo, signOut } from "../../../server/session";

export const GET = (req: Request) => api(req, currentUser);
export const POST = (req: Request) => api(req, async () => selectDemo((await body(req, ["email"])).email));
export const DELETE = (req: Request) => api(req, signOut);
