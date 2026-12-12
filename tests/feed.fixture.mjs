import { test } from "node:test";
import assert from "node:assert/strict";
import { update } from "../scripts/feed.mjs";

test("RSS refresh retains stable selections, deduplicates links and rejects invalid editions", () => {
  const channel = (items) =>
    '<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>' +
    items +
    "</channel></rss>";
  const item = (link, credit) => `<item>
    <title>Prueba &amp; lectura</title><link>${link}</link>
    <pubDate>Fri, 11 Dec 2026 12:00:00 +0100</pubDate>
    <category>Ciencia</category>${credit}
  </item>`;
  const sinc = item(
    "https://www.agenciasinc.es/Noticias/ejemplo",
    "<author>SINC</author>",
  );
  const voices = item(
    "https://es.globalvoices.org/2026/12/11/ejemplo/",
    "<dc:creator>Ejemplo</dc:creator>",
  );
  const feeds = {
    SINC: channel(sinc + sinc.replace("ejemplo", "ejemplo?ref=test")),
    "Global Voices": channel(voices),
  };
  const now = "2026-12-12T00:00:00.000Z";
  const first = update([], feeds, now);
  assert.equal(first.entries.length, 2);
  assert.equal(first.entries[0].title, "Prueba & lectura");
  assert.equal(first.entries[0].published, "2026-12-11T11:00:00.000Z");
  const next = update(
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
    channel(sinc.replace("www.agenciasinc.es", "example.invalid")),
    channel(sinc.replace("2026", "2027")),
  ]) {
    assert.throws(() =>
      update(first.entries, { ...feeds, SINC: invalid }, now),
    );
  }
});
