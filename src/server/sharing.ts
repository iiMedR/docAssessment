import { requireOwner } from "./access";
import { db } from "./db";
import { check, uuid } from "./http";
import { seeded } from "./session";

function role(value: unknown) {
  check(value === "EDITOR" || value === "VIEWER", "Expected EDITOR or VIEWER");
  return value;
}

export async function grants(actor: string, documentId: string) {
  await requireOwner(actor, documentId);
  return db.documentShare.findMany({ where: { documentId }, include: { user: true } });
}

export async function grant(actor: string, documentId: string, input: Record<string, unknown>) {
  await requireOwner(actor, documentId);
  const userId = uuid(input.userId);
  check(actor !== userId, "Cannot share with yourself");
  await db.user.findFirstOrThrow({ where: { id: userId, ...seeded } });
  return db.documentShare.create({ data: { documentId, userId, role: role(input.role) } });
}

export async function changeGrant(actor: string, documentId: string, recipient: string,
  input?: Record<string, unknown>) {
  await requireOwner(actor, documentId);
  const where = { documentId_userId: { documentId, userId: uuid(recipient) } };
  if (!input) return db.documentShare.delete({ where });
  return db.documentShare.update({ where, data: { role: role(input.role) } });
}

export async function recipients(actor: string, documentId: string) {
  await requireOwner(actor, documentId);
  return db.user.findMany({ where: { ...seeded, id: { not: actor } }, orderBy: { name: "asc" } });
}
