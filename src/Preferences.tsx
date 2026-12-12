import { useState } from "react";
import { Download, Upload, Check } from "lucide-react";
import { topicNames, topics } from "./catalog";
import {
  initialProfile,
  readBackup,
  saveBackup,
  type Profile,
} from "./profile";
import { ReaderDialog } from "./ReaderDialog";

export function Preferences({
  profile,
  update,
  close,
}: {
  profile: Profile;
  update: (profile: Profile) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(profile);
  const [message, setMessage] = useState("");
  const { lang } = draft;
  const es = lang === "es";
  const title = es ? "Preferencias" : "Preferences";
  async function importSettings(file: File) {
    try {
      const restored = await readBackup(file);
      setDraft(restored);
      setMessage(
        restored.lang === "es"
          ? "Al guardar se reemplazarán los ajustes y los guardados."
          : "Saving will replace settings and bookmarks.",
      );
    } catch {
      setMessage(
        es
          ? "No se pudo leer la copia. Elige un archivo de ajustes de esta aplicación."
          : "Could not read the backup. Choose a settings file from this app.",
      );
    }
  }
  return (
    <ReaderDialog lang={lang} label={title} close={close}>
      <form
        className="settings"
        lang={lang}
        onSubmit={(e) => {
          e.preventDefault();
          update(draft);
          close();
        }}
      >
        <h2>{title}</h2>
        <fieldset>
          <legend>{es ? "Idioma de la aplicación" : "App language"}</legend>
          <div className="choices">
            {(["es", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={code === lang}
                onClick={() => setDraft({ ...draft, lang: code })}
              >
                {code === "es" ? "Español" : "English"}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>
            {es ? "Temas para tu portada" : "Topics on your front page"}
          </legend>
          <div className="choices">
            {topics.map((topic) => {
              const active = draft.topics.includes(topic);
              const next = active
                ? draft.topics.filter((t) => t !== topic)
                : [...draft.topics, topic];
              return (
                <button
                  key={topic}
                  type="button"
                  disabled={next.length === 0}
                  aria-pressed={active}
                  onClick={() => setDraft({ ...draft, topics: next })}
                >
                  {active && <Check size={16} />}
                  {topicNames[topic][lang]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <label className="large-check">
          <input
            type="checkbox"
            checked={draft.size === "large"}
            onChange={(event) =>
              setDraft({
                ...draft,
                size: event.target.checked ? "large" : "normal",
              })
            }
          />
          {es ? "Texto grande" : "Larger text"}
        </label>
        <details>
          <summary>
            {es ? "Tus datos en este dispositivo" : "Your data on this device"}
          </summary>
          <p>
            {es
              ? "Los ajustes, favoritos y colecciones se guardan en este navegador. Si borras sus datos, se perderán. Esta copia incluye solo los ajustes y los identificadores de favoritos en texto legible. Guarda tus colecciones por separado."
              : "Settings, bookmarks and collections stay in this browser. Clearing browser data removes them. This readable backup includes only settings and bookmark IDs. Save your collections separately."}
          </p>
          <div className="choices">
            <button type="button" onClick={() => saveBackup(profile)}>
              <Download size={17} />
              {es ? "Descargar copia" : "Download backup"}
            </button>
            <label className="file-button">
              <Upload size={17} />
              {es ? "Abrir copia" : "Open backup"}
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importSettings(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setDraft({ ...initialProfile, lang });
              setMessage(
                es
                  ? "Al guardar se borrarán tus preferencias y favoritos locales."
                  : "Saving will clear your local preferences and bookmarks.",
              );
            }}
          >
            {es
              ? "Restablecer y quitar guardados"
              : "Reset and clear bookmarks"}
          </button>
          <p role="status">{message}</p>
        </details>
        <div className="actions">
          <button type="submit" className="primary">
            {es ? "Guardar cambios" : "Save changes"}
          </button>
          <button type="button" className="secondary" onClick={close}>
            {es ? "Cancelar" : "Cancel"}
          </button>
        </div>
      </form>
    </ReaderDialog>
  );
}
