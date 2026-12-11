import { useEffect, useState } from "react";

type T = { id: number; text: string; kind: "ok" | "error" };
let push: ((t: T) => void) | null = null;
let seq = 0;

export const toast = (text: string, kind: T["kind"] = "ok") => push?.({ id: ++seq, text, kind });

export function ToastHost() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    push = (t) => {
      setItems((xs) => [...xs.slice(-3), t]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), t.kind === "error" ? 9000 : 3000);
    };
    return () => { push = null; };
  }, []);
  return (
    <div className="toasts">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
