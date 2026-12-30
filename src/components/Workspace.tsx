"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, FileText, Files, FolderOpen, Plus, Upload, UsersRound, UserRound } from "lucide-react";
import { type User, type Summary, message, request } from "./api";
import { Brand, Permission } from "./common";
import { Switcher } from "./Accounts";

const filters = [
  { label: "All documents", icon: Files },
  { label: "Owned by me", icon: UserRound },
  { label: "Shared with me", icon: UsersRound },
];

export function Workspace({ user }: { user: User }) {
  const [docs, setDocs] = useState<Summary[]>();
  const [filter, setFilter] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    request<Summary[]>("documents", "GET", undefined, user).then(result => {
      if (active) setDocs(result);
    }).catch(e => { if (active) setError(message(e)); });
    function restore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      window.removeEventListener("pageshow", restore);
    };
  }, [user]);

  async function create(upload?: File) {
    if (busy) return;
    let form;
    if (upload) {
      if (!/\.txt$/i.test(upload.name) || upload.size > 1048576) {
        setError("Choose a UTF-8 .txt file no larger than 1 MiB.");
        return;
      }
      form = new FormData();
      form.append("file", upload);
    }
    setError("");
    setBusy(upload ? "Importing…" : "Creating…");
    try {
      const doc = await request<{ id: string }>(upload ? "documents/import" : "documents", "POST", form, user);
      location.assign("/documents/" + doc.id);
    } catch (e) {
      setError(message(e));
      setBusy("");
    }
  }

  const visible = docs?.filter(doc => filter === 0 || (doc.access === "OWNER") === (filter === 1));
  return <>
    <header className="appbar"><div className="wrap">
      <Brand/><Switcher user={user}/>
    </div></header>
    <main className="workspace wrap">
      <div className="topline">
        <h1>Documents</h1>
        <div className="actions">
          <button className="secondary" disabled={!!busy || !docs} aria-describedby="import-help"
            onClick={() => file.current?.click()}><Upload/>Import .txt</button>
          <input hidden type="file" ref={file} accept=".txt" aria-label="Text file" onChange={e => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (selected) void create(selected);
          }}/>
          <button className="primary" disabled={!!busy || !docs} onClick={() => create()}><Plus/>New document</button>
        </div>
      </div>
      <div className="filters">
        <nav aria-label="Document filters">
          {filters.map(({ label, icon: Icon }, index) =>
            <button key={label} aria-pressed={filter === index} onClick={() => setFilter(index)}><Icon/>{label}</button>)}
        </nav>
        <small id="import-help">UTF-8 .txt only · Max 1 MiB</small>
      </div>
      {busy && <p role="status">{busy}</p>}
      {error && <div role="alert">{error} <button className="link" onClick={() => location.reload()}>Reload workspace</button></div>}
      {!docs && !error && <p role="status">Loading documents…</p>}
      {visible && <section className="library" aria-label="Document list">
        {!visible.length ? <div className="empty center">
          <span><FolderOpen size={34}/></span>
          <h2>{filter === 2 ? "No shared documents" : "No documents yet"}</h2>
          <p>{filter === 2 ? "Documents others share with you will appear here." :
            "Create a document or import a text file to get started."}</p>
        </div> : <>
          <div className="columns headings"><span>Document</span><span>Owner</span><span>Last updated</span><span>Access</span></div>
          {visible.map(doc => <a className="columns doc" key={doc.id} href={"/documents/" + doc.id}>
            <span className="docname"><FileText/><strong>{doc.title}</strong></span>
            <span>{doc.owner.name}</span>
            <time dateTime={doc.updatedAt}>{new Date(doc.updatedAt).toLocaleString("en", {
              dateStyle: "medium", timeStyle: "short",
            })}</time>
            <Permission access={doc.access}/><ChevronRight size={16}/>
          </a>)}
        </>}
      </section>}
    </main>
  </>;
}
