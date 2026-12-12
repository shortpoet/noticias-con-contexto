import {
  ArrowUpRight,
  Bookmark,
  ArrowRight,
  Play,
  MessagesSquare,
  TvMinimal,
} from "lucide-react";
import { topicNames, type Item, type Language } from "./catalog";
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
      title={verb}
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
function Card({
  item,
  actions,
  lead = false,
}: {
  item: Item;
  actions: StoryActions;
  lead?: boolean;
}) {
  const { lang, open } = actions;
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
        <h3>
          <button
            type="button"
            className="open-story"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              open(item);
            }}
          >
            {content.title}
          </button>
        </h3>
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
  const content = item[lang];
  const es = lang === "es";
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
    <ReaderDialog label={content.title} lang={lang} close={close}>
      <div className="detail">
        <Byline item={item} lang={lang} />
        <h2>{content.title}</h2>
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
        <p>{content.summary}</p>
        <p>{content.context}</p>
        <div className="reflection">
          <h3>{content.question}</h3>
          <button type="button" className="text-button" onClick={ask}>
            <MessagesSquare size={19} />
            {es ? "Preparar una consulta" : "Prepare a question"}
          </button>
        </div>
        <p className="fine">
          {es
            ? "Ilustración original. El enlace abre la página del medio, que puede usar cookies."
            : "Original illustration. The link opens the publisher’s website, which may use cookies."}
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
