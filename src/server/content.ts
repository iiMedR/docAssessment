import type { Prisma } from "../generated/prisma/client";
import { ApiError, bytes, check, decode, fields } from "./http";

function safeText(value: unknown): asserts value is string {
  check(typeof value === "string" && !/[\u0000\uD800-\uDFFF]/u.test(value), "Invalid text");
}

export function title(value: unknown) {
  safeText(value);
  const trimmed = value.trim();
  check(trimmed && trimmed.length <= 200 && !/[\x00-\x1f]/.test(trimmed), "Invalid title");
  return trimmed;
}

const blocks = ["paragraph", "heading", "bulletList", "orderedList"];
const inline = ["text", "hardBreak"];

// Explicit subset of StarterKit. No raw HTML, links or arbitrary attributes.
function node(value: unknown, allowed: string[], depth: number) {
  check(depth <= 32, "Content too deeply nested");
  fields(value, ["type", "content", "attrs", "text", "marks"]);
  const { type, attrs, marks } = value;
  check(typeof type === "string" && allowed.includes(type), "Invalid document node");
  if (type === "text" || type === "hardBreak") {
    fields(value, type === "text" ? ["type", "text", "marks"] : ["type", "marks"]);
    if (type === "text") {
      safeText(value.text);
      check(value.text.length > 0);
    }
    if (marks !== undefined) {
      check(Array.isArray(marks) && marks.length <= 3);
      const remaining = new Set(["bold", "italic", "underline"]);
      for (const mark of marks) {
        fields(mark, ["type"]);
        check(typeof mark.type === "string" && remaining.delete(mark.type));
      }
    }
    return;
  }

  fields(value, ["type", "content", "attrs"]);
  if (type === "heading") {
    fields(attrs, ["level"]);
    check(typeof attrs.level === "number" && [1, 2, 3, 4, 5, 6].includes(attrs.level));
  } else if (type === "orderedList" && attrs !== undefined) {
    fields(attrs, ["start", "type"]);
    if (attrs.start !== undefined) check(Number.isSafeInteger(attrs.start) && Number(attrs.start) >= 0);
    check(attrs.type == null || (typeof attrs.type === "string" && ["1", "a", "A", "i", "I"].includes(attrs.type)));
  } else check(attrs === undefined);

  const children = value.content === undefined ? [] : value.content;
  const isInlineParent = type === "paragraph" || type === "heading";
  check(Array.isArray(children) && (isInlineParent || children.length > 0));
  children.forEach((child, index) => {
    if (isInlineParent) node(child, inline, depth + 1);
    else if (type === "orderedList" || type === "bulletList") node(child, ["listItem"], depth + 1);
    else node(child, type === "listItem" && index === 0 ? ["paragraph"] : blocks, depth + 1);
  });
}

export function content(value: unknown) {
  node(value, ["doc"], 0);
  return value as Prisma.InputJsonObject;
}

const maxFile = 1024 * 1024;

export async function importText(request: Request) {
  const mime = request.headers.get("content-type") ?? "";
  check(/^multipart\/form-data;/i.test(mime), "Expected multipart upload", 415);
  const data = await bytes(request, maxFile + 16384);
  let form: FormData;
  try {
    form = await new Response(data, { headers: { "Content-Type": mime } }).formData();
  } catch { throw new ApiError(400, "Malformed upload"); }
  const file = form.get("file");
  check(file instanceof File && [...form.keys()].length === 1, "Expected one file");
  check(/\.txt$/i.test(file.name), "Expected .txt file", 415);
  check(file.size <= maxFile, "File too large", 413);
  const text = decode(new Uint8Array(await file.arrayBuffer()));
  safeText(text);
  const lines = text.split(/\r\n?|\n/, 25001);
  check(lines.length <= 25000, "Too many lines", 413);
  const doc = { type: "doc", content: lines.map(line => line
    ? { type: "paragraph", content: [{ type: "text", text: line }] }
    : { type: "paragraph" }) };
  check(Buffer.byteLength(JSON.stringify(doc)) <= 3900000, "Document too large", 413);
  return { title: title(file.name.slice(0, -4)), content: content(doc) };
}
