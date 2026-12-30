import { Prisma } from "../generated/prisma/client";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function check(ok: unknown, message = "Invalid request", status = 400): asserts ok {
  if (!ok) throw new ApiError(status, message);
}

export function fields(value: unknown, allowed: string[]): asserts value is Record<string, unknown> {
  check(value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every(key => allowed.includes(key)));
}

export function uuid(value: unknown): string {
  check(typeof value === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value));
  return value.toLowerCase();
}

export async function bytes(request: Request, max: number) {
  check(Number(request.headers.get("content-length")) <= max, "Request too large", 413);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new ApiError(413, "Request too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export function decode(data: Uint8Array) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(data); }
  catch { throw new ApiError(400, "Expected UTF-8"); }
}

export async function body(request: Request, allowed: string[], optional = false) {
  const data = await bytes(request, 4_000_000);
  if (optional && !data.length) return {};
  check(/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? ""), "Expected JSON", 415);
  const raw = decode(data);
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw new ApiError(400, "Malformed JSON"); }
  fields(value, allowed);
  return value;
}

export async function api(request: Request, action: () => Promise<unknown>, status = 200) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const origin = request.headers.get("origin");
    if (request.method !== "GET" && origin) {
      const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.slice(0, -1);
      check(origin === protocol + "://" + request.headers.get("host"), "Cross-origin request denied", 403);
    }
    return Response.json(await action(), { status, headers });
  } catch (error) {
    let failure = new ApiError(500, "Internal server error");
    if (error instanceof ApiError) failure = error;
    else if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") failure = new ApiError(409, "Grant already exists");
      if (error.code === "P2025") failure = new ApiError(404, "Not found");
    }
    return Response.json({ error: failure.message }, { status: failure.status, headers });
  }
}
