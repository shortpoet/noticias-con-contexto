import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Language } from "./catalog";

export function ReaderDialog({
  label,
  lang,
  close,
  children,
}: {
  label: string;
  lang: Language;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={close}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className="dialog-inner">
        <button
          type="button"
          className="icon-button dismiss"
          onClick={close}
          aria-label={lang === "es" ? "Cerrar" : "Close"}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
