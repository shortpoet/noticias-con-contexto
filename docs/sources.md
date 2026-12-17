# Reader sources

## Spanish headlines

The build uses a [saved RSS selection](../public/headlines.json). The refresh command reads only the two feeds below. It keeps original Spanish titles even in the English interface. A headline reflects the publisher’s wording and perspective. The reader adds a topic and a question for checking sources. It does not reproduce articles, images or video.

- [Agencia SINC news](https://www.agenciasinc.es/feed/Noticias) from its [feed directory](https://www.agenciasinc.es/Sobre-SINC/RSS). Only stories credited to SINC in Ciencia or Tierra are eligible. These map to science and nature. [SINC’s terms](https://www.agenciasinc.es/Sobre-SINC/Licencia-CC) require attribution and a link, exclude other agencies and restrict collections predominantly made from SINC material. Each refresh selects equal numbers of SINC and Global Voices titles.
- [Global Voices en Español](https://es.globalvoices.org/feed/) under its [republication guidelines](https://es.globalvoices.org/about/pautas-de-republicacion/). The credit comes from the Spanish feed’s creator field and can name the translator. The original link carries the full byline. Announcements are excluded. Cultura and Ambiente map to culture and nature, with other international coverage under world.

The edition date is the last successful retrieval. Headline dates use each item’s publication time in UTC. The refresh skips invalid or future-dated items and reports the publisher, item number and reason on standard error. It selects up to two recent titles from each publisher.

A failed download or malformed feed stops the update. The previous snapshot also stays in place if either publisher has no usable headlines or its newest usable headline is older than the last one saved for that publisher. The [offline fixture](../tests/feed.fixture.mjs) exercises mixed valid and invalid items, duplicate URLs and retained IDs with `npm run test:feed`.

The front page shows the four newest matching titles across saved editions. Older entries remain in the snapshot so bookmarks and collections still resolve. IDs derive from the article’s HTTPS address without tracking parameters or fragments. A new URL is a new entry. For stable local storage, keep using the same browser and file path when replacing an edition. Browser data can still be lost.

## Archive

The [catalog](../public/catalog.json) contains six short readings and nine videos for discovery. Each entry summarizes one publisher’s material in Spanish and English and offers a question for further reading. This archive stays fixed when headlines refresh.

The publisher pages were checked on December 12, 2026. Dates refer to the publication or broadcast listed by the publisher. A missing date means the listing did not establish an exact publication date. The language identifies the linked edition. Some video pages do not identify an audio language.

## Reading

| Source | What the source supports |
| --- | --- |
| [NASA on Webb and the Carina Nebula](https://ciencia.nasa.gov/universo/webb-de-la-nasa-revela-precipicios-cosmicos-y-paisajes-resplandecientes-de-nacimiento-estelar/) | The July 12, 2022 release explains the infrared view, the cavity carved by hot stars and the estimated height of its largest peaks. |
| [UNESCO on the Monarch Butterfly Biosphere Reserve](https://whc.unesco.org/es/list/1290/) | The reserve description covers winter clusters in Mexico and the generations involved in migration. Its population estimates are unsuitable for a current census. |
| [La Gomera on the monument to Silbo Gomero](https://lagomera.travel/museos-y-visitas-de-interes/la-gomera/monumento-al-silbo-gomero/) | The island’s visitor guide describes communication across valleys and the hands depicted in José Darias’s sculpture. |
| [Panama Canal Authority on lock operation](https://pancanal.com/preguntas-frecuentes/) | The section on filling lock chambers describes gravity, floor openings and valves in the original locks. The text focuses on Gatún. |
| [Sagrada Família on the basilica interior, PDF](https://sagradafamilia.org/documents/20142/1693656/SF_Cuaderno_09_20260227_digital_AF.pdf/87ebe48d-de10-a60a-4055-bc0d4029600c#page=6) | The section on columns explains their branching shape and the path of the load down to the foundations. The file name alone does not establish publication date. |
| [NASA on observing auroras](https://ciencia.nasa.gov/guia-de-la-nasa-para-encontrar-y-fotografiar-auroras/) | The guide explains light emitted by oxygen and nitrogen and camera sensitivity. May 1, 2025 is the page update date. |

## Watching

The video descriptions come from the broadcasters’ written synopses. The videos were neither watched nor downloaded. The links open the specific programs on the broadcasters’ sites. Playback, actual subtitle tracks, regional rights, sign-in requirements and TV compatibility remain unverified.

| Program | Publisher listing |
| --- | --- |
| [ARTE Regards · Rescatadores de ballenas](https://www.arte.tv/es/videos/111747-005-A/arte-regards/) | Broadcast March 1, 2024. ARTE lists 31 minutes, rounded, and availability through February 27, 2029. The Spanish listing does not identify the audio or subtitle tracks. |
| [RTVE · Órbita Laika · La ciencia del sonido](https://www.rtve.es/play/videos/orbita-laika/7x06/6188362/) | Broadcast November 16, 2021. RTVE lists 56 minutes 56 seconds, Spanish audio and subtitles. |
| [RTVE · La aventura del saber · Colección Masaveu](https://www.rtve.es/play/videos/la-aventura-del-saber/coleccion-masaveu-arte-espanol-del-siglo-xx/16620016/) | Broadcast June 11, 2025. RTVE lists 15 minutes 14 seconds, Spanish audio and subtitles. |
| [Euronews · No Comment · Glaciares suizos](https://es.euronews.com/video/2026/10/01/los-glaciares-suizos-pierden-el-55-de-su-hielo-en-la-segunda-mayor-perdida-registrada) | Updated October 1, 2026. The text distinguishes local observations on the Rhône Glacier from a countrywide ice volume estimate. The page gives no separate publication date, runtime or audio details. |
| [RTVE · Despega la misión Artemis II](https://www.rtve.es/play/videos/programa/despega-mision-artemis-ii/17007878/) | RTVE dates the clip April 2, 2026 and lists 4 minutes 10 seconds, Spanish audio and subtitles. The date belongs to the clip. The [NASA launch listing](https://plus.nasa.gov/scheduled-video/la-tripulacion-de-artemis-ii-de-la-nasa-despega-hacia-la-luna-transmision-oficial/) is dated April 1. |
| [Canal UNED · El flamenco al compás de la historia](https://canal.uned.es/video/648195426ff5a7053e7db132) | Dated June 16, 2023. UNED lists 26 minutes 6 seconds, Spanish subtitles and the participating performers and researchers. |
| [Euronews · Made in Europe · Dulces de girasol](https://es.euronews.com/video/2026/06/19/dulces-revolucionarios-la-start-up-bavara-que-hace-chocolate-sostenible-de-girasoles) | The [accompanying article](https://es.euronews.com/2026/06/19/dulces-revolucionarios-la-start-up-bavara-que-hace-chocolate-sostenible-de-girasoles) confirms publication on June 19, 2026 and describes fermentation and roasting. The Spanish video page discloses AI-assisted translation of the text. No runtime or audio language was confirmed. |
| [EduCaixa · Comunicación animal](https://educaixa.org/es/-/recurso/comunicaci%C3%B3n-animal) | The teaching resource lists 2 minutes 16 seconds in Spanish, with no confirmed publication date. It identifies the spider species and the courtship movements. Registration is offered for saving materials. |
| [RTVE · El escarabajo verde · El arte de observar](https://www.rtve.es/play/videos/el-escarabajo-verde/arte-observar/17002620/) | Broadcast March 29, 2026. RTVE lists 30 minutes 1 second, Spanish audio and subtitles. The train is one example in a program on biomimicry. |
