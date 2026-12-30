import { db } from "./db";
import { accessible } from "./access";
import { content, title } from "./content";
import { check, uuid } from "./http";

export function create(ownerId: string, input: Record<string, unknown>) {
  return db.document.create({ data: {
    ownerId,
    title: input.title === undefined ? undefined : title(input.title),
    content: input.content === undefined ? undefined : content(input.content),
  } });
}

const summary = {
  id: true, ownerId: true, title: true, updatedAt: true,
  owner: { select: { name: true } },
} as const;

function withAccess<T extends { ownerId: string; shares: { role: "EDITOR" | "VIEWER" }[] }>(
  { shares, ...doc }: T, userId: string,
) {
  const access = doc.ownerId === userId ? "OWNER" : shares[0]?.role;
  return access ? { ...doc, access } : null;
}

export async function list(userId: string) {
  const docs = await db.document.findMany({
    where: accessible(userId), orderBy: { updatedAt: "desc" },
    select: { ...summary, shares: { where: { userId }, select: { role: true } } },
  });
  return docs.map(doc => withAccess(doc, userId)).filter(Boolean);
}

export async function read(userId: string, id: string) {
  const doc = await db.document.findFirstOrThrow({
    where: { id: uuid(id), ...accessible(userId) },
    include: { shares: { where: { userId }, select: { role: true } } },
  });
  const result = withAccess(doc, userId);
  check(result, "Not found", 404);
  return result;
}

export async function update(userId: string, id: string, input: Record<string, unknown>) {
  check(Object.keys(input).length, "Missing changes");
  const data = {
    title: input.title === undefined ? undefined : title(input.title),
    content: input.content === undefined ? undefined : content(input.content),
  };
  const [doc] = await db.document.updateManyAndReturn({
    where: { id: uuid(id), ...accessible(userId, true) }, data,
  });
  if (!doc) {
    await read(userId, id);
    check(false, "Edit access required", 403);
  }
  return doc;
}
