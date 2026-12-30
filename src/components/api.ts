import type { JSONContent } from "@tiptap/react";

export type Account = { name: string; email: string };
export type User = Account & { id: string };
export type Role = "VIEWER" | "EDITOR";
export type Summary = {
  id: string; title: string; updatedAt: string;
  owner: { name: string }; access: Role | "OWNER";
};
export type DocumentData = Pick<Summary, "id" | "title" | "access"> & { content: JSONContent };

export class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function message(error: unknown) {
  if (error instanceof RequestError) {
    if (error.status === 401) return "Your session expired or changed. Select your demo account again.";
    if (error.status === 404) return "This document is unavailable. It may have been removed or your access changed.";
    if (error.status === 403) return "You don’t have permission to do that. Check with the owner.";
    if (error.status === 409) return "This person already has access. Reopen sharing to see the latest permissions.";
    if (error.status >= 500) return "The server couldn’t complete your request. Try again.";
    return error.message;
  }
  return "Couldn’t reach Draftspace. Check your connection and try again.";
}

export async function request<T>(path: string, method = "GET", data?: object, actor?: Account): Promise<T> {
  const headers = new Headers();
  if (actor) headers.set("x-draftspace-account", actor.email);
  let body;
  if (data instanceof FormData) body = data;
  else if (data) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(data);
  }
  const response = await fetch("/api/" + path, {
    method, headers, body, cache: "no-store", signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new RequestError(response.status, detail?.error || "Request failed. Try again.");
  }
  return response.json();
}
