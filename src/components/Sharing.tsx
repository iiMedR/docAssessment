import { useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { message, request, type Role, type User } from "./api";
import { Modal, Avatar } from "./common";

type Grant = { userId: string; user: User; role: Role };

function RoleSelect({ label, role, onChange, disabled }: {
  label: string; role: Role; onChange: (role: Role) => void; disabled: boolean;
}) {
  return <select aria-label={label} value={role} disabled={disabled}
    onChange={event => onChange(event.target.value as Role)}>
    <option value="VIEWER">Viewer</option><option value="EDITOR">Editor</option>
  </select>;
}

export function Sharing({ id, user, close }: { id: string; user: User; close: () => void }) {
  const base = "documents/" + id;
  const [people, setPeople] = useState<User[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [person, setPerson] = useState("");
  const [role, setRole] = useState<Role>("VIEWER");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      request<User[]>(base + "/recipients", "GET", undefined, user),
      request<Grant[]>(base + "/shares", "GET", undefined, user),
    ]).then(([users, shares]) => {
      if (!active) return;
      setPeople(users);
      setGrants(shares);
      setLoading(false);
    }).catch(error => { if (active) setError(message(error)); });
    return () => { active = false; };
  }, [base, user]);

  async function modify(recipient: User, method: "POST" | "PATCH" | "DELETE", next?: Role) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const adding = method === "POST";
      const payload = adding ? { userId: recipient.id, role: next } : next ? { role: next } : undefined;
      const updated = await request<Grant>(base + "/shares" + (adding ? "" : "/" + recipient.id), method, payload, user);
      if (adding) {
        setGrants([...grants, { ...updated, user: recipient }]);
        setPerson("");
        setRole("VIEWER");
      } else if (next) {
        setGrants(grants.map(g => g.userId === recipient.id ? { ...g, role: updated.role } : g));
      } else setGrants(grants.filter(g => g.userId !== recipient.id));
      setNotice(next ? recipient.name + " can now " + (next === "EDITOR" ? "edit." : "view.") :
        "Removed access for " + recipient.name + ".");
    } catch (e) {
      setError(message(e));
    } finally { setBusy(false); }
  }

  const available = people.filter(p => !grants.some(g => g.userId === p.id));
  const selected = available.find(p => p.id === person);
  return <Modal label="Share document" close={close} busy={busy}>
    <h2>Share document</h2>
    {loading && !error && <p role="status">Loading permissions…</p>}
    {!!available.length && <>
      <div className="invite">
        <select disabled={busy} aria-label="Recipient" value={person} onChange={e => setPerson(e.target.value)}>
          <option value="">Select a person</option>
          {available.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <RoleSelect label="Access role" disabled={busy} role={role} onChange={setRole}/>
        <button className="primary" disabled={busy || !selected}
          onClick={() => selected && modify(selected, "POST", role)}><UserPlus/>Grant access</button>
      </div>
      <p>Editors can change the title and content. Viewers can only read.</p>
    </>}
    {!loading && <>
      <h3>People with access</h3>
      <div className="grant"><Avatar name={user.name}/><strong>{user.name} (you)</strong><span>Owner</span></div>
      {grants.map(g => <div className="grant" key={g.userId}>
        <Avatar name={g.user.name}/><strong>{g.user.name}</strong>
        <RoleSelect disabled={busy} label={"Role for " + g.user.name} role={g.role}
          onChange={next => modify(g.user, "PATCH", next)}/>
        <button className="icon" disabled={busy} aria-label={"Revoke access for " + g.user.name}
          title="Revoke access" onClick={() => modify(g.user, "DELETE")}><X/></button>
      </div>)}
    </>}
    {error && <p role="alert">{error} Close and reopen sharing to retry.</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="end"><button className="secondary" disabled={busy} onClick={close}>Done</button></div>
  </Modal>;
}
