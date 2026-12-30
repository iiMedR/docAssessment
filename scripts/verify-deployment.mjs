import assert from "node:assert/strict";

async function verify() {
  const url = new URL(process.argv[2]);
  const local = url.protocol === "http:" && url.hostname === "127.0.0.1";
  assert(local || (url.protocol === "https:" && url.hostname.endsWith(".vercel.app")));

  async function call(path, { method = "GET", cookie, email, expected = 200 } = {}) {
    const headers = new Headers({ origin: url.origin });
    if (cookie) headers.set("cookie", cookie);
    if (email) headers.set("content-type", "application/json");
    const response = await fetch(url.origin + path, {
      method, headers, redirect: "manual", signal: AbortSignal.timeout(30000),
      body: email ? JSON.stringify({ email }) : undefined,
    });
    console.log(method, path, response.status);
    assert.equal(response.status, expected);
    return response;
  }

  assert.match(await (await call("/")).text(), /Draftspace/);
  const users = await (await call("/api/demo-users")).json();
  assert.deepEqual(users.map(user => user.email).sort(), [
    "leo@example.test", "maya@example.test", "sam@example.test",
  ]);
  console.log("Three seeded accounts verified");

  await call("/api/session", { expected: 401 });
  const email = "maya@example.test";
  const login = await call("/api/session", { method: "POST", email });
  const raw = login.headers.getSetCookie().find(value => value.startsWith("draftspace="));
  assert.match(raw, /HttpOnly/i);
  assert.match(raw, /Secure/i);
  const cookie = raw.split(";")[0];
  const current = await (await call("/api/session", { cookie })).json();
  assert.equal(current.email, email);
  assert(Array.isArray(await (await call("/api/documents", { cookie })).json()));
  const logout = await call("/api/session", { method: "DELETE", cookie });
  assert(logout.headers.getSetCookie().some(value => /max-age=0/i.test(value)));
  console.log("Production smoke checks passed");
}

verify().catch(() => {
  // Avoid logging response bodies, cookies or request details.
  console.error("Verification failed. Check the URL, deployment protection and server configuration.");
  process.exitCode = 1;
});
