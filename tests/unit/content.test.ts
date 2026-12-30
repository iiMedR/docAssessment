import { expect, test } from "vitest";
import { content, title } from "../../src/server/content";

test("allows nested lists with formatted text", () => {
  const paragraph = { type: "paragraph", content: [{ type: "text", text: "item",
    marks: [{ type: "bold" }, { type: "italic" }, { type: "underline" }] }] };
  const nested = { type: "bulletList", content: [{ type: "listItem", content: [paragraph] }] };
  const value = { type: "doc", content: [{ type: "orderedList", attrs: { start: 1, type: null },
    content: [{ type: "listItem", content: [paragraph, nested] }] }] };
  expect(content(value)).toEqual(value);
});

test("rejects unsupported nodes, attributes, malformed lists and invalid strings", () => {
  for (const block of [
    { type: "heading", attrs: { level: 7 } },
    { type: "paragraph", attrs: { onclick: "x" } },
    { type: "bulletList", content: [{ type: "paragraph" }] },
    { type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link" }] }] },
    { type: "paragraph", content: [{ type: "text", text: "\0" }] },
  ]) expect(() => content({ type: "doc", content: [block] })).toThrow();
  expect(() => title("a".repeat(201))).toThrow();
});
