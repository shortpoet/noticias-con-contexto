import { useState } from "react";
import {
  type Contact,
  type UnlockedIdentity,
} from "@shortpoet/contact-verification";

export type ExchangeProps = {
  es: boolean;
  identity: UnlockedIdentity;
  preview: string;
  checkSelection: () => void;
  review: (decrypt: () => Promise<string>, sender: Contact) => Promise<void>;
};

export function useOperation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(operation: () => Promise<void>, failure: string) {
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function FingerprintCheck({
  es,
  value,
  confirm,
}: {
  es: boolean;
  value: string;
  confirm: (input: string) => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const input = new FormData(form).get("confirmation");
        if (typeof input === "string") confirm(input);
        form.reset();
      }}
    >
      <code>{value}</code>
      <p>
        {es
          ? "Llama a un número conocido o compara en persona. Pide la huella completa por ese canal."
          : "Call a known number or meet in person. Ask for the entire fingerprint through that channel."}
      </p>
      <label>
        {es
          ? "Huella recibida por otra vía"
          : "Fingerprint from another channel"}
        <input
          autoComplete="off"
          spellCheck={false}
          name="confirmation"
          required
        />
      </label>
      <button className="secondary">
        {es ? "Confirmar y recordar" : "Confirm and remember"}
      </button>
    </form>
  );
}

export function downloadArmor(armor: string, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([armor], { type: "application/pgp-encrypted" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function ArmorFile({
  title,
  read,
}: {
  title: string;
  read: (file: File) => void;
}) {
  return (
    <label className="file-button">
      {title}
      <input
        type="file"
        accept=".asc"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) read(file);
        }}
      />
    </label>
  );
}
