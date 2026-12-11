import { useEffect, useRef, useState } from "react";

export type DialogSpec = {
  title: string;
  message?: string;
  input?: { label?: string; value?: string; placeholder?: string; optional?: boolean; multiline?: boolean };
  checkbox?: { label: string; value: boolean };
  ok?: string;
  danger?: boolean;
};
export type DialogResult = { value: string; checked: boolean } | null;

type Pending = DialogSpec & { resolve: (r: DialogResult) => void };
let show: ((p: Pending) => void) | null = null;

/** Opens a modal; resolves to null on cancel. Inputs must be non-empty unless `optional`. */
export function ask(spec: DialogSpec): Promise<DialogResult> {
  return new Promise((resolve) => (show ? show({ ...spec, resolve }) : resolve(null)));
}

export const confirmDanger = (title: string, message: string, ok = "Delete") =>
  ask({ title, message, ok, danger: true }).then((r) => r !== null);

export function DialogHost() {
  const [p, setP] = useState<Pending | null>(null);
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState(false);
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    show = (next) => {
      setP(next);
      setValue(next.input?.value ?? "");
      setChecked(next.checkbox?.value ?? false);
    };
    return () => { show = null; };
  }, []);
  useEffect(() => {
    if (p?.input) setTimeout(() => input.current?.select(), 0);
  }, [p]);
  if (!p) return null;
  const close = (r: DialogResult) => { setP(null); p.resolve(r); };
  const canOk = !p.input || p.input.optional || value.trim().length > 0;
  const submit = () => canOk && close({ value: value.trim(), checked });
  return (
    <div className="overlay" onMouseDown={() => close(null)}>
      <form
        className="dialog"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        onKeyDown={(e) => e.key === "Escape" && close(null)}
      >
        <div className="dialog-title">{p.title}</div>
        {p.message && <p className="dialog-msg">{p.message}</p>}
        {p.input && (
          <label className="dialog-field">
            {p.input.label && <span className="muted small">{p.input.label}</span>}
            {p.input.multiline ? (
              <textarea
                ref={input}
                className="search dialog-textarea"
                rows={6}
                value={value}
                placeholder={p.input.placeholder}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && (e.preventDefault(), submit())}
                autoFocus
              />
            ) : (
              <input ref={input} className="search" value={value} placeholder={p.input.placeholder} onChange={(e) => setValue(e.target.value)} autoFocus />
            )}
          </label>
        )}
        {p.checkbox && (
          <label className="check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /> {p.checkbox.label}
          </label>
        )}
        <div className="dialog-buttons">
          <button type="button" className="btn" onClick={() => close(null)}>Cancel</button>
          <button type="submit" className={p.danger ? "btn danger-btn" : "btn pri"} disabled={!canOk} autoFocus={!p.input}>
            {p.ok ?? "OK"}
          </button>
        </div>
      </form>
    </div>
  );
}
