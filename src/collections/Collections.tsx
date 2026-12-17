import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Download,
  FileUp,
  MessagesSquare,
  Pencil,
  Plus,
  Trash2,
  TvMinimal,
} from "lucide-react";
import type { Item, Language } from "../catalog";
import { ReaderDialog } from "../ReaderDialog";
import { templates, type Guide } from "@shortpoet/question-guides";
import CollectionEditor, { type EditorState } from "./CollectionEditor";
import {
  downloadSelection,
  importSelection,
  loadCollections,
  observeCollections,
  previewSelection,
  saveCollections,
  type Collection,
} from "./storage";
import "./collections.css";

interface Props {
  lang: Language;
  items: Item[];
  open: (item: Item) => void;
  startGuide: (guide: Guide) => void;
}

type Panel =
  | EditorState
  | { kind: "delete"; collection: Collection }
  | { kind: "preview"; name: string; json: string }
  | { kind: "outdated" };

export default function Collections({ lang, items, open, startGuide }: Props) {
  const es = lang === "es";
  const [library, setLibrary] = useState(loadCollections);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [reading, setReading] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<"failed" | "changed" | null>(null);
  const refreshLibrary = useCallback(() => {
    if (panel && panel.kind !== "preview") return;
    const current = loadCollections();
    setLibrary(current);
    if (!panel) return;
    if (!current) {
      setPanel(null);
      return;
    }
    const selected = current.find((row) => row.name === panel.name);
    if (selected && previewSelection(selected.selection, items) === panel.json)
      return panel.json;
    setPanel({ kind: "outdated" });
  }, [items, panel]);

  useEffect(() => {
    refreshLibrary();
    return observeCollections(refreshLibrary);
  }, [refreshLibrary]);

  function downloadPreview() {
    const json = refreshLibrary();
    if (json) downloadSelection(json);
  }

  const titles = {
    new: es ? "Nueva colección" : "New collection",
    edit: es ? "Editar colección" : "Edit collection",
    import: es ? "Revisar colección" : "Review collection",
    delete: es ? "¿Eliminar colección?" : "Delete collection?",
    preview: es ? "Vista previa del archivo" : "File preview",
    outdated: es ? "Colección modificada" : "Collection changed",
  };
  const failed = es
    ? "No se han podido guardar las colecciones. Comprueba el espacio y los permisos de este navegador."
    : "Unable to save collections. Check browser storage and permissions.";
  const changed = es
    ? "Las colecciones han cambiado en otra ventana. Vuelve a cargar la página."
    : "Your collections have changed in another window. Reload the page.";

  if (!library)
    return (
      <p role="alert">
        {es
          ? "No se pudieron leer tus colecciones. Revisa los permisos del navegador."
          : "Unable to read collections. Check browser permissions."}
      </p>
    );
  function show(next: Panel | null) {
    setPanel(next);
    setError(null);
    setInvalid(false);
  }
  async function review(file: File) {
    setInvalid(false);
    setReading(true);
    const selection = await importSelection(file, items);
    setReading(false);
    if (selection) show({ kind: "import", selection });
    else setInvalid(true);
  }
  function commit(next: Collection[]) {
    if (!library) return;
    const status = saveCollections(library, next);
    if (status !== "saved") {
      setError(status);
      return;
    }
    setLibrary(next);
    show(null);
  }
  return (
    <section className="collections">
      <div className="collection-tools">
        <p>
          {es
            ? "Agrupa historias, vídeos y guías en este dispositivo. Puedes compartir una selección por archivo."
            : "Group stories, videos and guides on this device. Share a selection using a file."}
        </p>
        <div className="actions">
          <button
            className="primary"
            disabled={reading}
            onClick={() => show({ kind: "new" })}
          >
            <Plus size={19} />
            {titles.new}
          </button>
          <label className="file-button">
            <FileUp size={18} />
            {es ? "Importar colección" : "Import collection"}
            <input
              type="file"
              accept=".json"
              disabled={reading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void review(file);
              }}
            />
          </label>
        </div>
      </div>
      {reading && (
        <p role="status">{es ? "Leyendo archivo…" : "Reading file…"}</p>
      )}
      {invalid && (
        <p role="alert">
          {es
            ? "Archivo no válido. Elige una colección con títulos y guías de esta edición."
            : "Invalid file. Choose a collection containing titles and guides from this edition."}
        </p>
      )}
      {library.length === 0 && (
        <p className="fine">
          {es
            ? "Aún no tienes colecciones. Empieza con «Nueva colección» o abre una que te hayan enviado."
            : "No collections yet. Choose “New collection” or import one you received."}
        </p>
      )}
      {library.map((collection) => {
        const { name, selection } = collection;
        const json = previewSelection(selection, items);
        return (
          <details key={name} className="collection-row">
            <summary>
              <span>{name}</span>
              <ChevronDown size={22} />
            </summary>
            {!json && (
              <p>
                {es
                  ? "Hay títulos que ya no están en esta edición. Edita la colección antes de compartirla."
                  : "Some titles are unavailable in this edition. Edit the collection before sharing."}
              </p>
            )}
            {selection.items.map((id) => {
              const item = items.find((entry) => entry.id === id);
              if (!item) return null;
              const Icon = item.kind === "video" ? TvMinimal : BookOpen;
              return (
                <button
                  className="collection-entry"
                  key={id}
                  onClick={() => open(item)}
                >
                  <Icon size={20} />
                  {item[lang].title}
                  <ArrowRight size={18} />
                </button>
              );
            })}
            {selection.guides.map((id) => (
              <button
                className="collection-entry"
                key={id}
                onClick={() => startGuide(id)}
              >
                <MessagesSquare size={20} />
                {templates[id][lang].title}
                <ArrowRight size={18} />
              </button>
            ))}
            <div className="actions">
              <button
                className="secondary"
                disabled={reading}
                onClick={() => show({ kind: "edit", collection })}
              >
                <Pencil size={18} />
                {es ? "Editar" : "Edit"}
              </button>
              {json && (
                <button
                  className="secondary"
                  disabled={reading}
                  onClick={() => show({ kind: "preview", name, json })}
                >
                  <Download size={18} />
                  {es ? "Preparar archivo" : "Prepare file"}
                </button>
              )}
              <button
                className="text-button"
                disabled={reading}
                onClick={() => show({ kind: "delete", collection })}
              >
                <Trash2 size={18} />
                {es ? "Eliminar" : "Delete"}
              </button>
            </div>
          </details>
        );
      })}
      {panel && (
        <ReaderDialog
          label={titles[panel.kind]}
          lang={lang}
          close={() => show(null)}
        >
          <div className="collection-panel">
            <h2>{titles[panel.kind]}</h2>
            {panel.kind === "delete" ? (
              <>
                <p>
                  {es
                    ? "Se borrará de este dispositivo la colección"
                    : "This collection will be removed from this device"}{" "}
                  «{panel.collection.name}».
                </p>
                <div className="actions">
                  <button className="secondary" onClick={() => show(null)}>
                    {es ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    className="primary"
                    onClick={() =>
                      commit(library.filter((row) => row !== panel.collection))
                    }
                  >
                    {es ? "Eliminar colección" : "Delete collection"}
                  </button>
                </div>
              </>
            ) : panel.kind === "outdated" ? (
              <p role="alert">
                {es
                  ? "La colección cambió o se eliminó. Cierra esta ventana y revisa tus colecciones."
                  : "The collection changed or was deleted. Close this window and review your collections."}
              </p>
            ) : panel.kind === "preview" ? (
              <>
                <p>
                  {es
                    ? "Este archivo contiene solo identificadores públicos. La selección puede revelar tus intereses. No incluye el nombre local ni datos de tus consultas."
                    : "This file contains public IDs only. The selection may reveal your interests. It excludes the local name and any private question data."}
                </p>
                <pre>{panel.json}</pre>
                <p className="fine">
                  {es
                    ? "Guárdalo y decide tú a quién enviarlo."
                    : "Save the file and choose who receives it."}
                </p>
                <button className="primary" onClick={downloadPreview}>
                  <Download size={19} />
                  {es ? "Descargar archivo" : "Download file"}
                </button>
              </>
            ) : (
              <CollectionEditor
                state={panel}
                items={items}
                lang={lang}
                names={library.map((row) => row.name)}
                save={(entry) =>
                  commit(
                    panel.kind === "edit"
                      ? library.map((row) =>
                          row === panel.collection ? entry : row,
                        )
                      : [entry, ...library],
                  )
                }
              />
            )}
            {error && (
              <p role="alert">{error === "changed" ? changed : failed}</p>
            )}
          </div>
        </ReaderDialog>
      )}
    </section>
  );
}
