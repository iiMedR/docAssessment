"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, CloudCheck, CloudUpload, CloudAlert, UsersRound } from "lucide-react";
import { type DocumentData, type User, message, request } from "./api";
import { Permission } from "./common";
import { Switcher } from "./Accounts";
import { Sharing } from "./Sharing";
import { useAutosave } from "./useAutosave";
import { WritingArea } from "./WritingArea";

export function DocumentView({ user, id }: { user: User; id: string }) {
  const [doc, setDoc] = useState<DocumentData>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    request<DocumentData>("documents/" + id, "GET", undefined, user)
      .then(data => { if (active) setDoc(data); })
      .catch(e => { if (active) setError(message(e)); });
    function restore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      window.removeEventListener("pageshow", restore);
    };
  }, [id, user]);

  if (doc) return <EditorPage doc={doc} user={user}/>;
  return <main className="center">
    {error ? <>
      <p role="alert">{error}</p>
      <a className="secondary" href="/">Back to workspace</a>
      <button className="link" onClick={() => location.reload()}>Try again</button>
    </> : <p role="status">Opening document…</p>}
  </main>;
}

function EditorPage({ doc, user }: { doc: DocumentData; user: User }) {
  const [title, setTitle] = useState(doc.title);
  const [sharing, setSharing] = useState(false);
  const editable = doc.access !== "VIEWER";
  const save = useAutosave(doc, user);
  const StatusIcon = save.status === "Saved" ? CloudCheck : save.status === "Saving" ? CloudUpload : CloudAlert;

  async function back() {
    if (await save.flush()) location.assign("/");
  }

  return <>
    <header className="editorbar">
      <button aria-label="Back to workspace" title="Back to workspace" className="back" onClick={back}>
        <ArrowLeft/><span>Documents</span>
      </button>
      <div className="editor-state">
        {editable && <span role="status" className={save.status === "Save failed" ? "failed" : ""}>
          <StatusIcon size={18}/>{save.status}
        </span>}
        {doc.access !== "OWNER" && <Permission access={doc.access}/>}
      </div>
      {doc.access === "OWNER" && <button className="primary" onClick={() => setSharing(true)}>
        <UsersRound/>Share
      </button>}
      <Switcher user={user} beforeSwitch={save.flush}/>
    </header>
    {save.status === "Save failed" && <div role="alert" className="save-error">
      {save.failure} <button className="link" onClick={save.retry}>
        {save.expired ? "Continue as " + user.name + " and retry" : "Retry save"}
      </button>
      <a href="/" className="link">Leave without saving</a>
    </div>}
    <WritingArea doc={doc} editable={editable} change={save.change}>
      {editable ? <input className="title" aria-label="Document title" value={title} maxLength={200}
        placeholder="Untitled" onFocus={e => { if (title === "Untitled") e.target.select(); }}
        onChange={e => { setTitle(e.target.value); save.change({ title: e.target.value }); }}
        onBlur={() => { if (title.trim()) setTitle(title.trim()); }}/>
        : <h1 className="title">{title}</h1>}
    </WritingArea>
    {sharing && <Sharing id={doc.id} user={user} close={() => setSharing(false)}/>}
  </>;
}
