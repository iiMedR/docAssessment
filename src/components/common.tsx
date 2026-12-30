import { useEffect, useRef, type ReactNode } from "react";
import { Eye, PenLine, UserRound, X } from "lucide-react";
import type { Summary } from "./api";

export function Brand() {
  return <span className="brand">
    <svg width="34" height="36" viewBox="0 0 34 36" aria-hidden="true">
      <path d="M2 8Q2 5 5 4L20 1Q23 1 23 4V27L5 32Q2 33 2 29Z" fill="#93b9ff"/>
      <path d="M8 9Q8 6 11 6H20C37 6 37 34 20 34H11Q8 34 8 31Z" fill="#295be7"/>
      <path d="M15 13h4c8 0 8 14 0 14h-4z" fill="white"/>
    </svg>Draftspace
  </span>;
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true" data-tone={name.charCodeAt(0) % 5}>
    {name.split(" ").map(part => part[0]).join("")}
  </span>;
}

export function Permission({ access }: { access: Summary["access"] }) {
  const Icon = access === "OWNER" ? UserRound : access === "EDITOR" ? PenLine : Eye;
  return <span className="permission"><Icon size={15}/>{access === "OWNER" ? "Owner" : access === "EDITOR" ? "Editor" : "Viewer"}</span>;
}

export function Modal({ label, close, children, busy }: {
  label: string; close: () => void; children: ReactNode; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={label} onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <button className="icon close" aria-label="Close" disabled={busy} onClick={close}><X/></button>
    {children}
  </dialog>;
}
