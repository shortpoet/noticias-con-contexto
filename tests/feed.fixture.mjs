import { test } from "node:test";
import assert from "node:assert/strict";
import { updateHeadlines } from "../scripts/feed.mjs";

test("RSS refresh retains stable selections, deduplicates links and rejects invalid editions", () => {
  const channel = (items) =>
    '<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>' +
    items +
    "</channel></rss>";
  const published = "Fri, 11 Dec 2026 12:00:00 +0100";
  const title = "<title>Prueba &amp; lectura</title>";
  const item = (link, credit) => `<item>
    ${title}<link>${link}</link>
    <pubDate>${published}</pubDate>
    <category>Ciencia</category>${credit}
  </item>`;
  const sinc = item(
    "https://www.agenciasinc.es/Noticias/ejemplo",
    "<author>SINC</author>",
  );
  const creator = "<dc:creator>Ejemplo</dc:creator>";
  const voices = item(
    "https://es.globalvoices.org/2026/12/11/ejemplo/",
    creator,
  );
  const feeds = {
    SINC: channel(sinc + sinc.replace("ejemplo", "ejemplo?ref=test")),
    "Global Voices": channel(voices),
  };
  const now = "2026-12-12T00:00:00.000Z";
  const first = updateHeadlines([], feeds, now);
  assert.equal(first.entries.length, 2);
  assert.equal(first.entries[0].title, "Prueba & lectura");
  assert.equal(first.entries[0].published, "2026-12-11T11:00:00.000Z");
  const wrongSource = sinc.replace("www.agenciasinc.es", "example.invalid");
  const future = sinc.replace("2026", "2027");
  const mixed = {
    SINC: channel(
      wrongSource + future + sinc.replace(published, "invalid") + sinc,
    ),
    "Global Voices": channel(
      voices.replace(title, "") +
        item("invalid", creator) +
        voices.replace(creator, "") +
        voices,
    ),
  };
  assert.deepEqual(updateHeadlines([], mixed, now), first);
  const next = updateHeadlines(
    first.entries,
    { ...feeds, SINC: channel(sinc.replace("ejemplo", "otro")) },
    now,
  );
  assert.equal(next.entries.length, 3);
  for (const saved of first.entries)
    assert.deepEqual(
      next.entries.find((row) => row.id === saved.id),
      saved,
    );
  for (const invalid of [
    "<rss>",
    channel(sinc.replace("SINC", "EFE")),
    channel(wrongSource),
    channel(future),
    channel(sinc.replace("2026", "2025")),
  ]) {
    assert.throws(() =>
      updateHeadlines(first.entries, { ...feeds, SINC: invalid }, now),
    );
  }
});
