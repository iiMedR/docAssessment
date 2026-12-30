import { useCallback, useEffect, useRef, useState } from "react";
import { type DocumentData, type User, message, request, RequestError } from "./api";

type Draft = Pick<DocumentData, "title" | "content">;
type Status = "Saving" | "Saved" | "Save failed";

export function useAutosave(doc: DocumentData, user: User) {
  const latest = useRef<Draft>({ title: doc.title, content: doc.content });
  const version = useRef(0);
  const acknowledged = useRef(0);
  const flight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [status, setStatus] = useState<Status>("Saved");
  const [failure, setFailure] = useState("");
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    function guard(event: BeforeUnloadEvent) {
      if (version.current !== acknowledged.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("beforeunload", guard);
    };
  }, []);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (flight.current) return flight.current;

    async function drain() {
      while (acknowledged.current !== version.current) {
        const sending = version.current;
        const snapshot = latest.current;
        if (!snapshot.title.trim()) {
          setStatus("Save failed");
          setFailure("Enter a document title to save.");
          return false;
        }
        setStatus("Saving");
        try {
          await request("documents/" + doc.id, "PATCH", snapshot, user);
          // Never replace local content with an older response.
          acknowledged.current = sending;
        } catch (error) {
          clearTimeout(timer.current);
          setFailure(message(error));
          setExpired(error instanceof RequestError && error.status === 401);
          setStatus("Save failed");
          return false;
        }
      }
      setStatus("Saved");
      setFailure("");
      setExpired(false);
      return true;
    }

    flight.current = drain().finally(() => { flight.current = null; });
    return flight.current;
  }, [doc.id, user]);

  const change = useCallback((next: Partial<Draft>) => {
    latest.current = { ...latest.current, ...next };
    version.current++;
    clearTimeout(timer.current);
    setStatus("Saving");
    timer.current = setTimeout(flush, 650);
  }, [flush]);

  async function retry() {
    if (expired) {
      try {
        await request("session", "POST", { email: user.email });
        setExpired(false);
      } catch (error) {
        setFailure(message(error));
        return;
      }
    }
    await flush();
  }

  return { change, flush, status, failure, expired, retry };
}
