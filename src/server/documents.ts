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

const summary = { id: true, ownerId: true, title: true, updatedAt: true } as const;

export async function list(userId: string) {
  const docs = await db.document.findMany({
    where: accessible(userId), orderBy: { updatedAt: "desc" },
    select: { ...summary, shares: { where: { userId }, select: { role: true } } },
  });
  return docs.flatMap(({ shares, ...doc }) => {
    const access = doc.ownerId === userId ? "OWNER" : shares[0]?.role;
    return access ? [{ ...doc, access }] : [];
  });
}

export function read(userId: string, id: string) {
  return db.document.findFirstOrThrow({ where: { id: uuid(id), ...accessible(userId) } });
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
