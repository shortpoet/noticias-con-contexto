import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clipboard,
  Hammer,
  LockKeyhole,
  MessagesSquare,
  Newspaper,
  Paperclip,
  ReceiptText,
  X,
} from "lucide-react";
import {
  composePrompt,
  templates,
  guideIds,
  type Guide,
  type Language,
} from "@shortpoet/question-guides";
import { maxCharacters, readDocument, type FileIssue } from "./readDocument";
import { copy } from "./copy";
import "./guides.css";

const icons = {
  news: Newspaper,
  compare: MessagesSquare,
  estimate: ReceiptText,
  renovation: Hammer,
} satisfies Record<Guide, typeof Newspaper>;
const choices = guideIds.map((id) => ({ id, Icon: icons[id] }));

interface GuidesProps {
  lang: Language;
  initialTopic: string;
  initialGuide: Guide;
}

interface PreviewProps {
  lang: Language;
  prompt: string;
  onBack: (value: string) => void;
  onClear: () => void;
}

function Preview({ lang, prompt, onBack, onClear }: PreviewProps) {
  const t = copy[lang];
  const [text, setText] = useState(prompt);
  const [result, setResult] = useState<
    "copied" | "copyFailed" | "pending" | "idle"
  >("idle");

  async function copyPrompt() {
    setResult("pending");
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("copyFailed");
    }
  }

  return (
    <div className="guide-preview">
      <button className="guide-link" onClick={() => onBack(text)}>
        <ArrowLeft aria-hidden /> {t.back}
      </button>
      <h2 tabIndex={-1} ref={focusHeading}>
        <label htmlFor="guide-preview">{t.edit}</label>
      </h2>
      <textarea
        id="guide-preview"
        aria-describedby="guide-copy-notice"
        spellCheck={false}
        autoComplete="off"
        rows={12}
        value={text}
        readOnly={result === "pending"}
        onChange={(event) => {
          setText(event.target.value);
          setResult("idle");
        }}
      />
      <p id="guide-copy-notice" className="guide-notice">
        <LockKeyhole aria-hidden />
        {t.beforeCopy}
      </p>
      <div className="guide-actions">
        <button
          className="guide-primary"
          onClick={copyPrompt}
          disabled={!text.trim() || result === "pending"}
        >
          {result === "copied" ? (
            <Check aria-hidden />
          ) : (
            <Clipboard aria-hidden />
          )}{" "}
          {t.copy}
        </button>
        <button className="guide-link" onClick={onClear}>
          {t.clear}
        </button>
      </div>
      <p role="status">
        {result === "copied" || result === "copyFailed" ? t[result] : ""}
      </p>
    </div>
  );
}

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus();
}

export default function Guides({
  lang,
  initialTopic,
  initialGuide,
}: GuidesProps) {
  const t = copy[lang];
  const [guide, setGuide] = useState<Guide>(initialGuide);
  const [question, setQuestion] = useState(initialTopic);
  const [excerpt, setExcerpt] = useState<string | null>(null);
  const [skippedPages, setSkippedPages] = useState<number[]>([]);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [priorEdit, setPriorEdit] = useState<{
    original: string;
    edited: string;
  } | null>(null);
  const [reading, setReading] = useState(false);
  const [fileIssue, setFileIssue] = useState<FileIssue | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const template = templates[guide][lang];
  const canPrepare =
    !reading && (Boolean(question.trim()) || Boolean(excerpt?.trim()));

  async function loadFile(file: File) {
    setReading(true);
    setFileIssue(null);
    const result = await readDocument(file);
    if ("text" in result) {
      setExcerpt(result.text);
      setSkippedPages(result.skippedPages);
    } else setFileIssue(result.issue);
    setReading(false);
  }

  function prepare() {
    if (!canPrepare) return;
    const original = composePrompt(guide, lang, question, excerpt ?? "");
    if (priorEdit) {
      if (original === priorEdit.original) {
        setPrompt(priorEdit.edited);
        return;
      }
      if (!window.confirm(t.replace)) return;
      setPriorEdit(null);
    }
    setPrompt(original);
  }

  function returnToDraft(text: string) {
    const original = priorEdit?.original ?? prompt;
    if (original !== null)
      setPriorEdit(original === text ? null : { original, edited: text });
    setPrompt(null);
    heading.current?.focus();
  }

  function clearDraft() {
    setQuestion("");
    setExcerpt(null);
    setFileIssue(null);
    setPriorEdit(null);
    setPrompt(null);
    heading.current?.focus();
  }

  return (
    <section className="guides" aria-labelledby="guide-title">
      <h1 id="guide-title" tabIndex={-1} ref={heading}>
        {t.title}
      </h1>
      <p className="guide-intro">{t.intro}</p>
      {prompt !== null ? (
        <Preview
          lang={lang}
          prompt={prompt}
          onBack={returnToDraft}
          onClear={clearDraft}
        />
      ) : (
        <div className="guide-layout">
          <fieldset>
            <legend>{t.choose}</legend>
            {choices.map(({ id, Icon }) => (
              <label key={id} className="guide-option">
                <input
                  type="radio"
                  name="guide"
                  value={id}
                  checked={guide === id}
                  onChange={() => setGuide(id)}
                />
                <Icon aria-hidden /> {templates[id][lang].title}
                {id === guide && <Check aria-hidden className="guide-check" />}
              </label>
            ))}
          </fieldset>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              prepare();
            }}
          >
            <h2>
              <label htmlFor="guide-question">{template.label}</label>
            </h2>
            <textarea
              id="guide-question"
              value={question}
              placeholder={template.example}
              rows={4}
              maxLength={maxCharacters}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => setQuestion(event.target.value)}
            />
            <details key={guide}>
              <summary>{t.why}</summary>
              <p>{template.explanation}</p>
            </details>
            {excerpt === null ? (
              <div className="guide-document">
                <input
                  ref={fileInput}
                  hidden
                  type="file"
                  accept=".txt,.pdf"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void loadFile(file);
                  }}
                />
                <button
                  className="guide-outline"
                  type="button"
                  disabled={reading}
                  aria-describedby="guide-limits"
                  onClick={() => fileInput.current?.click()}
                >
                  <Paperclip aria-hidden /> {t.attach}
                </button>
                <span id="guide-limits">{t.limits}</span>
                <div role="status">
                  {reading && t.reading}
                  {fileIssue && t[fileIssue]}
                </div>
              </div>
            ) : (
              <div className="guide-document">
                <label htmlFor="guide-excerpt">{t.excerpt}</label>
                <p id="guide-check">
                  {skippedPages.length > 0 && (
                    <strong role="status">
                      {t.skipped} {skippedPages.join(", ")}.{" "}
                    </strong>
                  )}
                  {t.check}
                </p>
                <textarea
                  id="guide-excerpt"
                  aria-describedby="guide-check"
                  rows={6}
                  spellCheck={false}
                  autoComplete="off"
                  maxLength={maxCharacters}
                  value={excerpt}
                  onChange={(event) => setExcerpt(event.target.value)}
                />
                <button
                  className="guide-link"
                  type="button"
                  onClick={() => {
                    setExcerpt(null);
                    setPriorEdit(null);
                  }}
                >
                  <X aria-hidden /> {t.remove}
                </button>
              </div>
            )}
            <p className="guide-notice">
              <LockKeyhole aria-hidden /> {t.local}
            </p>
            <div className="guide-actions">
              <button
                type="submit"
                className="guide-primary"
                disabled={!canPrepare}
              >
                {t.next}
                <ArrowRight aria-hidden />
              </button>
              {(question || excerpt !== null) && (
                <button
                  type="button"
                  className="guide-link"
                  disabled={reading}
                  onClick={clearDraft}
                >
                  {t.clear}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
