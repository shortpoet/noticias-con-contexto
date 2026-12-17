import { lazy, Suspense, useState } from "react";
import type { Item, Language } from "../catalog";
import type { SharingAccount } from "./groups";
import "./sharing.css";

export type { SharingAccount } from "./groups";
export type SharingProps = {
  lang: Language;
  items: Item[];
  account?: SharingAccount;
};
const PrivateKeyUnlock = lazy(() => import("./PrivateKeyUnlock"));

export function SharingPanel(props: SharingProps) {
  const [open, setOpen] = useState(false);
  const es = props.lang === "es";
  return (
    <details
      className="sharing"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{es ? "Compartir con cifrado" : "Encrypted sharing"}</summary>
      {open && (
        <div className="sharing-body">
          {globalThis.crypto?.subtle ? (
            <Suspense
              fallback={<p role="status">{es ? "Abriendo…" : "Opening…"}</p>}
            >
              <PrivateKeyUnlock {...props} />
            </Suspense>
          ) : (
            <p role="alert">
              {es
                ? "Necesitas un navegador con criptografía segura."
                : "A browser with secure cryptography is required."}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
