import { toggleSelection } from "../toggleSelection";
import { useState } from "react";
import { Check } from "lucide-react";
import { type Item, type Language } from "../catalog";
import { templates, guideIds } from "@shortpoet/question-guides";
import {
  maxSelectionItems,
  maxNameLength,
  type Selection,
  type Collection,
} from "./storage";

export type EditorState =
  | { kind: "new" }
  | { kind: "edit"; collection: Collection }
  | { kind: "import"; selection: Selection };

interface EditorProps {
  state: EditorState;
  items: Item[];
  lang: Language;
  names: string[];
  save: (collection: Collection) => void;
}

export default function CollectionEditor({
  state,
  items,
  lang,
  names,
  save,
}: EditorProps) {
  const es = lang === "es";
  const importing = state.kind === "import";
  const original = state.kind === "edit" ? state.collection.name : "";
  const [name, setName] = useState(original);
  const [draft, setDraft] = useState<Selection>(() => {
    if (state.kind === "import") return state.selection;
    if (state.kind === "new") return { version: 1, items: [], guides: [] };
    const { selection } = state.collection;
    return {
      ...selection,
      items: selection.items.filter((id) =>
        items.some((item) => item.id === id),
      ),
    };
  });
  const unavailable =
    state.kind === "edit" &&
    state.collection.selection.items.some(
      (id) => !items.some((item) => item.id === id),
    );
  const duplicate = names.some(
    (value) =>
      value !== original && value.toLowerCase() === name.trim().toLowerCase(),
  );
  const canSave =
    name.trim() && !duplicate && draft.items.length + draft.guides.length > 0;
  const full = draft.items.length >= maxSelectionItems;
  const currentItems = importing
    ? items.filter((item) => draft.items.includes(item.id))
    : items;
  const currentGuides = importing
    ? guideIds.filter((id) => draft.guides.includes(id))
    : guideIds;

  return (
    <form
      className="collection-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) save({ name: name.trim(), selection: draft });
      }}
    >
      <p>
        {importing
          ? es
            ? "Revisa el contenido antes de añadir una copia a este dispositivo."
            : "Review the contents before adding a copy to this device."
          : es
            ? "Elige al menos una historia, un vídeo o una guía."
            : "Choose at least one story, video or guide."}
      </p>
      <label className="collection-name">
        {es ? "Nombre en este dispositivo" : "Name on this device"}
        <input
          type="text"
          value={name}
          autoComplete="off"
          spellCheck={false}
          maxLength={maxNameLength}
          aria-invalid={duplicate}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>
      {duplicate && (
        <p role="alert">
          {es
            ? "Ya tienes una colección con ese nombre. Elige otro."
            : "That name is already taken. Choose a different one."}
        </p>
      )}
      {unavailable && (
        <p role="alert">
          {es
            ? "Al guardar se quitarán los títulos que ya no están en esta edición."
            : "Saving removes titles no longer available in this edition."}
        </p>
      )}
      {currentItems.length > 0 && (
        <fieldset>
          <legend>{es ? "Historias y vídeos" : "Stories and videos"}</legend>
          {full && !importing && (
            <p role="status">
              {es
                ? "Para añadir otro título, desmarca uno."
                : "Uncheck a title to add another."}
            </p>
          )}
          {currentItems.map((item) =>
            importing ? (
              <p key={item.id}>{item[lang].title}</p>
            ) : (
              <label key={item.id}>
                <input
                  type="checkbox"
                  disabled={full && !draft.items.includes(item.id)}
                  checked={draft.items.includes(item.id)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      items: toggleSelection(draft.items, item.id),
                    })
                  }
                />
                {item[lang].title}
              </label>
            ),
          )}
        </fieldset>
      )}
      {currentGuides.length > 0 && (
        <fieldset>
          <legend>{es ? "Guías de consulta" : "Question guides"}</legend>
          {currentGuides.map((id) =>
            importing ? (
              <p key={id}>{templates[id][lang].title}</p>
            ) : (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={draft.guides.includes(id)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      guides: toggleSelection(draft.guides, id),
                    })
                  }
                />
                {templates[id][lang].title}
              </label>
            ),
          )}
        </fieldset>
      )}
      <button type="submit" className="primary" disabled={!canSave}>
        <Check size={19} />
        {importing
          ? es
            ? "Añadir colección"
            : "Add collection"
          : es
            ? "Guardar colección"
            : "Save collection"}
      </button>
    </form>
  );
}
