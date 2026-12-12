import { toggleSelection } from "./toggleSelection";
import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bookmark,
  ArrowRight,
  BookOpen,
  MessagesSquare,
  Settings2,
  TvMinimal,
  WifiOff,
  Library,
} from "lucide-react";
import "./reader.css";
import { standalone, imageSource } from "./editionAssets";
import { readEdition, type Item } from "./catalog";
import { useProfile } from "./profile";
import { Preferences } from "./Preferences";
import { VideoShelf } from "./VideoShelf";
import { questionFor, StoryDetail, Stories } from "./Stories";
import Guides from "./guides/Guides";
import type { Guide } from "@shortpoet/question-guides";
import Collections from "./collections/Collections";
import { SharingPanel } from "./sharing/SharingPanel";

const GroupSharing =
  import.meta.env.MODE === "portable"
    ? null
    : lazy(() => import("./GroupSharing"));

const sections = [
  { id: "portada", es: "Portada", en: "Home", icon: BookOpen },
  { id: "videos", es: "Vídeos", en: "Videos", icon: TvMinimal },
  { id: "consultar", es: "Consultar", en: "Ask", icon: MessagesSquare },
  { id: "guardados", es: "Guardados", en: "Saved", icon: Bookmark },
  { id: "colecciones", es: "Colecciones", en: "Collections", icon: Library },
] as const;
const currentSection = () =>
  sections.find((section) => location.hash === "#" + section.id)?.id ??
  "portada";
function Reader() {
  const { profile, failed, update } = useProfile();
  const { lang, saved } = profile;
  const es = lang === "es";
  const [section, setSection] = useState(currentSection);
  const [edition, setEdition] = useState<
    Awaited<ReturnType<typeof readEdition>> | "failed" | null
  >(null);
  const [active, setActive] = useState<Item | null>(null);
  const [settings, setSettings] = useState(false);
  const [topic, setTopic] = useState("");
  const [guide, setGuide] = useState<Guide>("news");
  const [offline, setOffline] = useState(!navigator.onLine);
  const [ready, setReady] = useState(standalone);
  useEffect(() => {
    const changePage = () => {
      setActive(null);
      setSettings(false);
      const next = currentSection();
      if (next !== "consultar") {
        setTopic("");
        setGuide("news");
      }
      setSection(next);
      window.scrollTo(0, 0);
      document.querySelector("main")?.focus();
    };
    const connection = () => setOffline(!navigator.onLine);
    window.addEventListener("hashchange", changePage);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    void readEdition()
      .then(setEdition)
      .catch(() => setEdition("failed"));
    if (!standalone && import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(() => setReady(true))
        .catch(() => setReady(false));
    }
    return () => {
      window.removeEventListener("hashchange", changePage);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.size = profile.size;
  }, [lang, profile.size]);
  function toggle(id: string) {
    update({
      saved: toggleSelection(saved, id),
    });
  }
  const actions = { lang, saved, toggle, open: setActive };
  const items = edition && edition !== "failed" ? edition.items : [];
  const videos = items.filter((item) => item.kind === "video");
  const home = section === "portada";
  const watch = section === "videos";
  const titles = {
    portada: es ? "En portada" : "Top stories",
    videos: es ? "Vídeos" : "Videos",
    guardados: es ? "Tus guardados" : "Your bookmarks",
    consultar: "",
    colecciones: es ? "Colecciones" : "Collections",
  };
  const matchesTopic = (item: Item) => profile.topics.includes(item.topic);
  const stories = items.filter(
    (item) => item.kind === "story" && matchesTopic(item),
  );
  const news = items
    .filter((item) => item.kind === "headline" && matchesTopic(item))
    .slice(0, 4);
  const featuredVideos = videos.filter(matchesTopic).slice(0, 3);
  const bookmarks = items.filter((item) => saved.includes(item.id));
  const label = es ? "Preferencias" : "Preferences";
  return (
    <>
      <header>
        <div className="container masthead">
          <a className="brand" href="#portada">
            <img src={imageSource("/mark.svg")} width="42" height="42" alt="" />
            <span>
              Noticias <em>con contexto</em>
            </span>
          </a>
          <nav aria-label={es ? "Principal" : "Main"}>
            {sections.map(({ id, icon: Icon, ...labels }) => (
              <a
                key={id}
                aria-current={section === id ? "page" : undefined}
                href={"#" + id}
              >
                <Icon size={19} />
                {labels[lang]}
              </a>
            ))}
          </nav>
          <button
            type="button"
            className="options"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              setSettings(true);
            }}
            aria-label={label}
            title={label}
          >
            <Settings2 size={21} />
            <span>{label}</span>
          </button>
        </div>
      </header>
      <main tabIndex={-1} className="container">
        {failed && (
          <p role="alert">
            {es
              ? "No se han podido leer o guardar tus ajustes en este navegador."
              : "Could not read or save preferences in this browser."}
          </p>
        )}
        {offline && (
          <p className="offline" role="status">
            <WifiOff size={18} />
            {es
              ? "Sin conexión. Los enlaces externos necesitan internet."
              : "Offline. External links need internet."}
          </p>
        )}
        {section === "consultar" ? (
          <Guides
            key={topic}
            lang={lang}
            initialTopic={topic}
            initialGuide={guide}
          />
        ) : (
          <>
            <div className="page-label">
              <h1>{titles[section]}</h1>
              {home && edition && edition !== "failed" && (
                <span className="edition-label">
                  {es ? "Edición del " : "Edition of "}
                  <time dateTime={edition.refreshed}>
                    {new Intl.DateTimeFormat(lang, {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    }).format(new Date(edition.refreshed))}
                  </time>
                </span>
              )}
              {watch && (
                <span className="edition-label">
                  {es ? "Archivo" : "Archive"}
                </span>
              )}
            </div>
            {edition === null ? (
              <p role="status">
                {es ? "Abriendo la edición…" : "Opening edition…"}
              </p>
            ) : items.length === 0 ? (
              <p role="alert">
                {es
                  ? "No se pudo abrir esta edición."
                  : "Unable to open this edition."}{" "}
                <button className="secondary" onClick={() => location.reload()}>
                  {es ? "Volver a intentar" : "Try again"}
                </button>
              </p>
            ) : (
              <>
                {home && (
                  <div className="front-layout">
                    <section className="headlines">
                      <section className="news">
                        <div className="more">
                          <h2>{es ? "Titulares" : "Headlines in Spanish"}</h2>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => {
                              document.getElementById("archivo")?.focus();
                            }}
                          >
                            {es ? "Ir al archivo" : "Skip to archive"}
                            <ArrowRight size={18} />
                          </button>
                        </div>
                        {news.length ? (
                          <Stories items={news} actions={actions} />
                        ) : (
                          <p>
                            {es
                              ? "No hay titulares de los temas elegidos."
                              : "No headlines for your topics."}
                          </p>
                        )}
                      </section>
                      <div className="more">
                        <h2 id="archivo" tabIndex={-1}>
                          {es ? "Lecturas de archivo" : "From the archive"}
                        </h2>
                      </div>
                      <Stories items={stories} actions={actions} featured />
                    </section>
                    <aside className="video-column">
                      <div className="more">
                        <h2>
                          <TvMinimal size={23} />
                          {es ? "Vídeos" : "Videos"}
                        </h2>
                        <a href="#videos">
                          {es ? "Ver todos" : "View all"}
                          <ArrowRight size={18} />
                        </a>
                      </div>
                      <Stories items={featuredVideos} actions={actions} />
                    </aside>
                  </div>
                )}
                {section === "colecciones" && (
                  <Collections
                    lang={lang}
                    items={items}
                    open={setActive}
                    startGuide={(chosen) => {
                      setGuide(chosen);
                      location.hash = "consultar";
                    }}
                  />
                )}
                {section === "colecciones" && !GroupSharing && (
                  <SharingPanel lang={lang} items={items} />
                )}
                {section === "colecciones" && GroupSharing && (
                  <Suspense
                    fallback={
                      <p role="status">
                        {es ? "Abriendo cuenta…" : "Opening account…"}
                      </p>
                    }
                  >
                    <GroupSharing lang={lang} items={items} />
                  </Suspense>
                )}
                {section === "guardados" && (
                  <a className="text-button library-link" href="#colecciones">
                    <Library size={19} />
                    {es ? "Organizar colecciones" : "Organize collections"}
                  </a>
                )}
                {watch && <VideoShelf items={videos} actions={actions} />}
                {section === "guardados" &&
                  (bookmarks.length ? (
                    <Stories items={bookmarks} actions={actions} />
                  ) : (
                    <div className="empty">
                      <Bookmark size={34} />
                      <p>
                        {es
                          ? "Pulsa el marcador de una historia o un vídeo para encontrarlo aquí."
                          : "Tap the bookmark on a story or video to find it here."}
                      </p>
                      <a className="primary" href="#portada">
                        {es ? "Ir a la portada" : "Go home"}
                      </a>
                    </div>
                  ))}
              </>
            )}
          </>
        )}
      </main>
      <footer className="container">
        <span>
          {es
            ? "Edición guardada · Sin actualización automática"
            : "Saved edition · No automatic news updates"}
        </span>
        <span>
          {ready && items.length > 0
            ? es
              ? "Lectura sin conexión disponible"
              : "Ready to read offline"
            : es
              ? "Sin copia sin conexión confirmada"
              : "Offline copy unconfirmed"}
        </span>
      </footer>
      {active && (
        <StoryDetail
          item={active}
          actions={actions}
          close={() => setActive(null)}
          ask={() => {
            const text = active[lang];
            setTopic(
              text.title +
                " — " +
                active.source +
                "\n" +
                active.url +
                "\n\n" +
                questionFor(active, lang),
            );
            setActive(null);
            location.hash = "consultar";
          }}
        />
      )}
      {settings && (
        <Preferences
          profile={profile}
          update={update}
          close={() => setSettings(false)}
        />
      )}
    </>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(<Reader />);
