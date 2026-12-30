"use client";

import { ArrowRight, Check, ChevronDown, Info, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { type Account, message, request } from "./api";
import { Avatar, Brand, Modal } from "./common";

type SwitchProps = { user: Account; beforeSwitch?: () => Promise<boolean> };

function Choices({ user, beforeSwitch, onBusy }: Partial<SwitchProps> & { onBusy?: (v: boolean) => void }) {
  const [people, setPeople] = useState<Account[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    request<Account[]>("demo-users").then(data => {
      if (active) setPeople(data);
    }).catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [attempt]);

  async function select(person?: Account) {
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (beforeSwitch && !await beforeSwitch()) {
        setError("Unsaved changes. Close this dialog and retry the save before switching.");
        return;
      }
      if (person) await request("session", "POST", { email: person.email });
      else await request("session", "DELETE");
      if (user) location.assign("/");
      else location.reload();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  return <>
    <h1>{user ? "Switch demo account" : "Choose a demo account"}</h1>
    <p>{user ? "Switching opens that account’s workspace." : "Select a profile to open its workspace."}</p>
    <div className="choices">
      {!people.length && !error && <p role="status">Loading accounts…</p>}
      {people.map(person => {
        const current = user?.email === person.email;
        return <button key={person.email} className="person" disabled={busy || current}
          onClick={() => select(person)}>
          <Avatar name={person.name}/>
          <span className="identity">{person.name}<small>{person.email}</small></span>
          {current ? <Check aria-label="Current account"/> : <ArrowRight/>}
        </button>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    {!people.length && error && <button className="secondary" onClick={() => setAttempt(n => n + 1)}>Retry</button>}
    {user && <button className="plain" onClick={() => select()} disabled={busy}><LogOut/>Sign out</button>}
  </>;
}

export function Accounts() {
  return <main className="login center">
    <Brand/>
    <section className="chooser"><Choices/></section>
    <p className="note"><Info size={16}/>Demo only. Anyone can access these accounts.</p>
  </main>;
}

export function Switcher(props: SwitchProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return <>
    <button className="switch" aria-label={"Switch demo account, " + props.user.name}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Avatar name={props.user.name}/><span>{props.user.name}</span><ChevronDown size={16}/>
    </button>
    {open && <Modal label="Switch demo account" close={() => setOpen(false)} busy={busy}>
      <Choices {...props} onBusy={setBusy}/>
    </Modal>}
  </>;
}
