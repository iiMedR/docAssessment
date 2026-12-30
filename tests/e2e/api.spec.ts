import "dotenv/config";
import { test, expect, type APIRequestContext, type APIResponse } from "@playwright/test";
import { db } from "../../src/server/db";

const docs = "/api/documents";
const session = "/api/session";
const created: string[] = [];

async function login(request: APIRequestContext, name = "maya") {
  const response = await request.post(session, { data: { email: name + "@example.test" } });
  expect(response.status()).toBe(200);
  return response.json();
}

async function track(response: APIResponse) {
  expect(response.status()).toBe(201);
  const doc = await response.json();
  created.push(doc.id);
  return doc;
}

test.afterEach(async () => {
  if (created.length) await db.document.deleteMany({ where: { id: { in: created.splice(0) } } });
});
test.afterAll(async () => { await db.$disconnect(); });

test("demo session rejects forged identity, switches and signs out", async ({ request }) => {
  expect(await (await request.get("/api/demo-users")).json()).toHaveLength(3);
  expect((await request.get(docs)).status()).toBe(401);
  expect((await request.post(session, { data: { userId: "maya" } })).status()).toBe(400);
  const maya = await login(request);
  const cookie = (await request.storageState()).cookies.find(c => c.name === "draftspace")!;
  expect(cookie.httpOnly).toBe(true);
  const sam = await login(request, "sam");
  expect(await (await request.get(session)).json()).toEqual(sam);
  expect((await request.get(docs, { headers: { "x-draftspace-account": maya.email } })).status()).toBe(401);
  expect(await (await request.get(session)).json()).toEqual(sam);
  const forged = cookie.value.replace(maya.id, sam.id);
  expect((await request.get(docs, { headers: { cookie: "draftspace=" + forged } })).status()).toBe(401);
  expect((await request.delete(session)).status()).toBe(200);
  expect((await request.get(session)).status()).toBe(401);
});

test("owner creates, edits and reopens rich text", async ({ request }) => {
  const owner = await login(request);
  expect((await request.post(docs, { headers: { Origin: "https://other.example" } })).status()).toBe(403);
  expect((await request.post(docs, { data: { ownerId: owner.id } })).status()).toBe(400);
  const doc = await track(await request.post(docs, { headers: { Origin: "http://127.0.0.1:3100" } }));
  expect(doc.ownerId).toBe(owner.id);
  expect(doc.content.content).toEqual([{ type: "paragraph" }]);
  const url = docs + "/" + doc.id;
  for (const data of [{ title: " " }, { content: { type: "doc", content: [{ type: "text" }] } }]) {
    expect((await request.patch(url, { data })).status()).toBe(400);
  }
  const content = { type: "doc", content: [{ type: "heading", attrs: { level: 2 },
    content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }] };
  expect((await request.patch(url, { data: { title: " Draft ", content } })).status()).toBe(200);
  expect(await (await request.get(url)).json()).toMatchObject({ title: "Draft", content, access: "OWNER" });
  expect(await (await request.get(docs)).json()).toContainEqual(expect.objectContaining({
    id: doc.id, access: "OWNER", owner: { name: owner.name },
  }));
  expect((await db.document.findUniqueOrThrow({ where: { id: doc.id } })).content).toEqual(content);
});

test("owner grants, upgrades and revokes while access follows the current grant", async ({ request }) => {
  const owner = await login(request);
  const doc = await track(await request.post(docs, { data: { title: "Shared" } }));
  const url = docs + "/" + doc.id;
  const shares = url + "/shares";
  const users = await (await request.get(url + "/recipients")).json();
  expect(users).toHaveLength(2);
  const userId = users.find((u: { email: string }) => u.email === "leo@example.test").id;
  const data = { userId, role: "VIEWER" };
  expect((await request.post(shares, { data: { ...data, userId: owner.id } })).status()).toBe(400);
  expect((await request.post(shares, { data })).status()).toBe(201);
  expect((await request.post(shares, { data })).status()).toBe(409);
  expect(await (await request.get(shares)).json()).toMatchObject([data]);
  expect(await db.documentShare.count({ where: { documentId: doc.id, userId } })).toBe(1);

  await login(request, "sam");
  expect((await request.get(url)).status()).toBe(404);
  expect((await request.patch(url, { data: { title: "Denied" } })).status()).toBe(404);
  expect(await (await request.get(docs)).json()).not.toContainEqual(expect.objectContaining({ id: doc.id }));

  await login(request, "leo");
  expect((await request.get(url)).status()).toBe(200);
  expect(await (await request.get(docs)).json()).toContainEqual(expect.objectContaining({ id: doc.id, access: "VIEWER" }));
  expect((await request.patch(url, { data: { title: "Denied" } })).status()).toBe(403);
  const grant = shares + "/" + userId;
  const upgrade = { data: { role: "EDITOR" } };
  expect((await request.patch(grant, upgrade)).status()).toBe(403);
  await login(request);
  expect((await request.patch(grant, upgrade)).status()).toBe(200);
  await login(request, "leo");
  const edit = { data: { title: "Edited", content: { type: "doc", content: [{ type: "paragraph",
    content: [{ type: "text", text: "From Leo" }] }] } } };
  expect((await request.patch(url, edit)).status()).toBe(200);
  expect((await request.get(shares)).status()).toBe(403);
  expect((await request.post(shares, { data })).status()).toBe(403);
  expect((await request.delete(grant)).status()).toBe(403);
  await login(request);
  expect(await (await request.get(url)).json()).toMatchObject(edit.data);
  expect((await request.delete(grant)).status()).toBe(200);
  await login(request, "leo");
  expect((await request.patch(url, edit)).status()).toBe(404);
  expect((await request.get(url)).status()).toBe(404);
});

test("imports UTF-8 literally with blank and trailing lines and rejects invalid uploads", async ({ request }) => {
  await login(request);
  const upload = (name: string, buffer: Buffer) => request.post(docs + "/import", {
    multipart: { file: { name, buffer, mimeType: "text/plain" } },
  });
  expect((await upload("notes.html", Buffer.from("abc"))).status()).toBe(415);
  expect((await upload("notes.txt", Buffer.from([255]))).status()).toBe(400);
  expect((await upload("notes.txt", Buffer.alloc(1048577))).status()).toBe(413);
  const doc = await track(await upload("notes.txt", Buffer.from("café\r\n\n<script>x</script>\r")));
  const paragraph = { type: "paragraph" };
  expect(doc.title).toBe("notes");
  expect(doc.content).toEqual({ type: "doc", content: [
    { ...paragraph, content: [{ type: "text", text: "café" }] }, paragraph,
    { ...paragraph, content: [{ type: "text", text: "<script>x</script>" }] }, paragraph,
  ] });
  expect((await request.patch(docs + "/" + doc.id, { data: { content: doc.content } })).status()).toBe(200);
});
