import {
  ArrowUpRight,
  Bookmark,
  ArrowRight,
  Play,
  MessagesSquare,
  TvMinimal,
} from "lucide-react";
import { publishers, topicNames, type Item, type Language } from "./catalog";
import { maxBookmarks } from "./profile";
import { ReaderDialog } from "./ReaderDialog";
import { imageSource } from "./editionAssets";

export type StoryActions = {
  lang: Language;
  saved: string[];
  toggle: (id: string) => void;
  open: (item: Item) => void;
};
function Save({ item, actions }: { item: Item; actions: StoryActions }) {
  const { lang, saved, toggle } = actions;
  const active = saved.includes(item.id);
  const full = !active && saved.length >= maxBookmarks;
  const verb = active
    ? lang === "es"
      ? "Quitar de guardados"
      : "Remove bookmark"
    : lang === "es"
      ? "Guardar"
      : "Save";
  return (
    <button
      type="button"
      aria-label={verb + " · " + item[lang].title}
      disabled={full}
      title={
        full
          ? lang === "es"
            ? "Quita un marcador para guardar otro."
            : "Remove a bookmark to save another."
          : verb
      }
      aria-pressed={active}
      className="icon-button save"
      onClick={() => toggle(item.id)}
    >
      <Bookmark size={21} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
function Byline({ item, lang }: { item: Item; lang: Language }) {
  return (
    <div className="byline">
      <span>{topicNames[item.topic][lang]}</span>
      <b aria-hidden="true">·</b>
      {item.source}
    </div>
  );
}
function OpenStory({ item, actions }: { item: Item; actions: StoryActions }) {
  return (
    <h3>
      <button
        type="button"
        className="open-story"
        lang={item.kind === "headline" ? item.language : actions.lang}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          actions.open(item);
        }}
      >
        {item[actions.lang].title}
      </button>
    </h3>
  );
}
function HeadlineCard({
  item,
  actions,
}: {
  item: Extract<Item, { kind: "headline" }>;
  actions: StoryActions;
}) {
  return (
    <article className="headline">
      <Byline item={item} lang={actions.lang} />
      <time dateTime={item.published}>
        {new Intl.DateTimeFormat(actions.lang, {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(item.published))}
      </time>
      <OpenStory item={item} actions={actions} />
      <Save item={item} actions={actions} />
    </article>
  );
}
function Card({
  item,
  actions,
  lead = false,
}: {
  item: Item;
  actions: StoryActions;
  lead?: boolean;
}) {
  if (item.kind === "headline")
    return <HeadlineCard item={item} actions={actions} />;
  const { lang } = actions;
  const video = item.kind === "video";
  const es = lang === "es";
  const content = item[lang];
  return (
    <article className={lead ? "story lead" : "story"}>
      <div className="cover">
        <img
          width="960"
          height="600"
          src={imageSource("/art/" + item.id + ".svg")}
          alt=""
        />
        {video && (
          <span className="play">
            <Play size={22} fill="currentColor" />
            {item.duration}
          </span>
        )}
      </div>
      <div className="story-body">
        <Byline item={item} lang={lang} />
        <OpenStory item={item} actions={actions} />
        {lead && <p>{content.summary}</p>}
        <div className="story-controls">
          {lead && (
            <span className="primary">
              {es ? "Leer historia" : "Read story"}
              <ArrowRight size={19} />
            </span>
          )}
          <Save item={item} actions={actions} />
        </div>
      </div>
    </article>
  );
}
export function Stories({
  items,
  actions,
  featured = false,
}: {
  items: Item[];
  actions: StoryActions;
  featured?: boolean;
}) {
  const first = featured ? items[0] : undefined;
  return (
    <>
      {first && <Card item={first} actions={actions} lead />}
      <section className="grid">
        {items.slice(first ? 1 : 0).map((item) => (
          <Card key={item.id} item={item} actions={actions} />
        ))}
      </section>
    </>
  );
}
export function questionFor(item: Item, lang: Language) {
  if (item.kind !== "headline") return item[lang].question;
  return lang === "es"
    ? "¿Qué fuentes puedo consultar para contrastar este titular?"
    : "Which sources can I check this headline against?";
}
export function StoryDetail({
  item,
  actions,
  close,
  ask,
}: {
  item: Item;
  actions: StoryActions;
  close: () => void;
  ask: () => void;
}) {
  const { lang } = actions;
  const es = lang === "es";
  const title = item[lang].title;
  const news = item.kind === "headline";
  const language =
    item.language === "es"
      ? es
        ? "Español"
        : "Spanish"
      : es
        ? "Inglés"
        : "English";
  const date = item.published
    ? new Intl.DateTimeFormat(lang, {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(new Date(item.published))
    : es
      ? "Fecha sin confirmar"
      : "Date unconfirmed";
  const video = item.kind === "video";
  return (
    <ReaderDialog label={title} lang={lang} close={close}>
      <div className="detail">
        <Byline item={item} lang={lang} />
        <h2 lang={news ? "es" : lang}>{title}</h2>
        <div className="metadata">
          {es ? "Fuente en " + language.toLowerCase() : "Source in " + language}{" "}
          · {date}
          {item.duration && " · " + item.duration}
        </div>
        <div className="actions">
          <a
            className="primary"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {video
              ? es
                ? "Ver en "
                : "Watch on "
              : es
                ? "Abrir en "
                : "Open on "}
            {item.source}
            <ArrowUpRight size={18} />
          </a>
          <Save item={item} actions={actions} />
        </div>
        {news ? (
          <p className="fine">
            {es ? "Crédito del canal RSS" : "RSS credit"} · {item.author} ·{" "}
            <a
              href={publishers[item.source].license}
              target="_blank"
              rel="noopener noreferrer"
            >
              {publishers[item.source].terms}
            </a>
          </p>
        ) : (
          <>
            <p>{item[lang].summary}</p>
            <p>{item[lang].context}</p>
          </>
        )}
        <div className="reflection">
          <h3>{questionFor(item, lang)}</h3>
          <button type="button" className="text-button" onClick={ask}>
            <MessagesSquare size={19} />
            {es ? "Preparar una consulta" : "Prepare a question"}
          </button>
        </div>
        <p className="fine">
          {!news && (es ? "Ilustración original. " : "Original illustration. ")}
          {es
            ? "El enlace abre la página del medio, que puede usar cookies."
            : "The link opens the publisher’s website, which may use cookies."}
        </p>
      </div>
    </ReaderDialog>
  );
}
export function TelevisionHelp({ lang }: { lang: Language }) {
  const es = lang === "es";
  return (
    <details className="tv-help">
      <summary>
        <TvMinimal size={21} />
        {es ? "Cómo verlo en la televisión" : "How to watch on TV"}
      </summary>
      <p>
        {es
          ? "Abre el vídeo en la página del medio. En Safari, si el reproductor ofrece AirPlay, pulsa su icono y elige tu televisor compatible. Algunos vídeos requieren una cuenta o solo funcionan en ciertos países."
          : "Open the video on the publisher’s site. In Safari, if the player offers AirPlay, select its icon and choose a compatible TV. Some videos require an account or only play in certain countries."}
      </p>
    </details>
  );
}
