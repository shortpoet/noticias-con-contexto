# Noticias con contexto

Un lector bilingüe para explorar historias, guardar recursos y preparar preguntas para contrastar fuentes. La edición funciona sin cuenta ni suscripción a una herramienta de IA.

**Para leer sin conexión**, descarga el archivo completo `Noticias.html` de quien preparó la edición. Ábrelo directamente en el navegador. Si ya tienes la carpeta compilada, abre `dist/Noticias.html`. Los dos archivos `index.html` ofrecen un enlace a la copia local cuando se abren desde el ordenador.

La portada muestra hasta cuatro titulares en español según tus intereses. La fecha de la edición indica cuándo se consultaron las fuentes. Cada titular conserva su fecha de publicación y abre una ficha con el enlace al medio. Para leer los artículos completos necesitas conexión. Para recibir titulares nuevos, abre una edición más reciente. El archivo incluye seis lecturas y nueve enlaces a vídeos. Consulta las [fuentes y fechas](docs/sources.md). Los vídeos se abren en la web de cada medio y necesitan conexión. La reproducción en un televisor depende del dispositivo y del reproductor.

## Cómo usarlo

- **Portada** permite abrir una historia, consultar su fuente y guardarla. En **Preferencias** puedes elegir los temas, el idioma y el tamaño del texto.
- **Consultar** prepara una pregunta editable. Puedes añadir un TXT o un PDF con texto. Si hay páginas sin texto legible, revisa el aviso de páginas omitidas y comprueba el original. Comprueba las cifras y quita los datos privados antes de copiar. Tú decides si lo pegas en otro servicio.
- **Colecciones** agrupa lecturas, vídeos y guías. Al exportar, revisa la selección. El archivo es legible y puede revelar tus intereses. Solo se puede importar en una edición que conozca todos los elementos.

El navegador guarda los ajustes, favoritos y colecciones en este dispositivo. Borrar sus datos elimina estos elementos. La copia de preferencias incluye los favoritos. Cada colección se exporta aparte. Los borradores se pierden al salir de Consultar.

En el sitio de desarrollo, abre **Colecciones** para crear una cuenta con una llave de acceso y administrar grupos. La lectura sigue disponible sin iniciar sesión. Consulta [cuentas y permisos](docs/accounts.md).

Para [compartir una colección cifrada](docs/encrypted-collections.md), compara las huellas por otra vía conocida antes de enviar. Iniciar sesión no confirma quién está al otro lado.

## Local development

Use Node.js 26.13.0 and npm from the project root.

1. Install from the public lockfile with dependency scripts disabled.
2. Build from the checked-in headlines. This creates the hosted reader, its offline cache and response headers, then writes the same standalone edition to `.kept/Noticias.html` and `dist/Noticias.html`.
3. Distribute just `Noticias.html` for local reading. Omit it from the hosted assets. It contains its own content security policy and stays outside the service worker cache.

```sh
npm ci --ignore-scripts
npm run build
```

Run `npm test -- --browser chromium` or `npm test -- --browser webkit` to build and check the current edition. After a build, `npm run test:built -- --browser chromium` checks that exact output without rebuilding.

For a new edition, run `npm run refresh` with network access. Review the changes to [the headline snapshot](public/headlines.json), then run `npm run build`. Refresh replaces the snapshot only after both sources validate. A failed refresh leaves the previous copy available. The command makes no commits or deployments. Run `npm run portable` to rebuild just the copy in `.kept/`. The [source notes](docs/sources.md) explain credits, dates and retention.

The [verification workflow](.github/workflows/verify.yml) exercises a packed [question guide library](packages/question-guides/README.md), the static app under local Workers emulation, and the standalone HTML file. Browser storage for local files can vary by browser and file location. Prefer a dedicated HTTPS origin for persistent use.

See [privacy and release boundaries](docs/security.md) before hosting. The repository has no production route or automatic deployment.
