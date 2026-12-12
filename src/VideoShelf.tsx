import { useState } from "react";
import { topics, topicNames, type Item } from "./catalog";
import { Stories, TelevisionHelp, type StoryActions } from "./Stories";

export function VideoShelf({
  items,
  actions,
}: {
  items: Item[];
  actions: StoryActions;
}) {
  const { lang } = actions;
  const [topic, setTopic] = useState<Item["topic"] | "all">("all");
  const available = topics.filter((key) =>
    items.some((item) => item.topic === key),
  );
  const selected =
    topic === "all" ? items : items.filter((item) => item.topic === topic);
  const es = lang === "es";
  return (
    <>
      <div className="video-toolbar">
        <div
          className="choices"
          role="group"
          aria-label={es ? "Filtrar por tema" : "Filter by topic"}
        >
          <button
            aria-pressed={topic === "all"}
            onClick={() => setTopic("all")}
          >
            {es ? "Todos" : "All"}
          </button>
          {available.map((key) => (
            <button
              key={key}
              aria-pressed={key === topic}
              onClick={() => setTopic(key)}
            >
              {topicNames[key][lang]}
            </button>
          ))}
        </div>
        <TelevisionHelp lang={lang} />
      </div>
      <Stories items={selected} actions={actions} />
    </>
  );
}
