import { db } from "./db";
import { check, uuid } from "./http";

export function accessible(userId: string, write = false) {
  return { OR: [
    { ownerId: userId },
    { shares: { some: { userId, role: write ? "EDITOR" as const : undefined } } },
  ] };
}

export async function requireOwner(userId: string, documentId: string) {
  const doc = await db.document.findFirst({
    where: { id: uuid(documentId), ...accessible(userId) }, select: { ownerId: true },
  });
  check(doc, "Not found", 404);
  check(doc.ownerId === userId, "Owner access required", 403);
}
