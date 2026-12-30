import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { demoUsers } from "../../prisma/users";
import { db } from "./db";
import { check } from "./http";

const name = "draftspace";
const lifetime = 8 * 60 * 60;
const options = {
  path: "/", httpOnly: true, sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
export const seeded = { email: { in: demoUsers.map(user => user.email) } };

function sign(payload: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing session configuration");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

// Deliberate demo impersonation. Never use this endpoint for production identity.
export async function selectDemo(email: unknown) {
  check(typeof email === "string" && seeded.email.in.includes(email), "Unknown demo account");
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const payload = user.id + "." + (Date.now() + lifetime * 1000);
  (await cookies()).set(name, payload + "." + sign(payload), { ...options, maxAge: lifetime });
  return user;
}

export async function signOut() {
  (await cookies()).set(name, "", { ...options, maxAge: 0 });
  return { signedOut: true };
}

export async function currentUser() {
  const token = (await cookies()).get(name)?.value ?? "";
  const match = /^([a-f0-9-]{36})\.(\d{13})\.([\w-]{43})$/.exec(token);
  check(match && Number(match[2]) > Date.now()
    && timingSafeEqual(Buffer.from(match[3]), Buffer.from(sign(match[1] + "." + match[2]))),
    "Sign in required", 401);
  const user = await db.user.findFirst({ where: { id: match[1], ...seeded } });
  check(user, "Sign in required", 401);
  // A stale tab may veto an operation, but can never select the actor.
  const expected = (await headers()).get("x-draftspace-account");
  check(!expected || expected === user.email, "Demo account changed", 401);
  return user;
}
