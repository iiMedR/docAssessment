import { currentUser } from "../server/session";
import { ApiError } from "../server/http";
import { Accounts } from "./Accounts";
import { Workspace } from "./Workspace";
import { DocumentView } from "./DocumentView";

export async function Draftspace({ documentId }: { documentId?: string }) {
  let user;
  try {
    user = await currentUser();
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error;
    return <Accounts />;
  }
  return documentId
    ? <DocumentView user={user} id={documentId} />
    : <Workspace user={user} />;
}
