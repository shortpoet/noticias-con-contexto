# Noticias con contexto

Un lector bilingüe para explorar historias, guardar recursos y preparar preguntas para contrastar fuentes. La edición de muestra funciona sin cuenta ni suscripción a una herramienta de IA.

**Es una selección de archivo.** Incluye seis lecturas y nueve enlaces a vídeos. Consulta las [fuentes y fechas](docs/sources.md). Los vídeos se abren en la web de cada medio y necesitan conexión. La reproducción en un televisor depende del dispositivo y del reproductor.

**Para leer sin conexión**, abre `Noticias.html` en el navegador. Si tienes la carpeta compilada, los dos archivos `index.html` enlazan a la edición local.

## Cómo usarlo

- **Portada** permite abrir una historia, consultar su fuente y guardarla. En **Preferencias** puedes elegir los temas, el idioma y el tamaño del texto.
- **Consultar** prepara una pregunta editable. Puedes añadir un TXT o un PDF con texto. Comprueba las cifras y quita los datos privados antes de copiar. Tú decides si lo pegas en otro servicio.
- **Colecciones** agrupa lecturas, vídeos y guías. Al exportar, revisa la selección. El archivo es legible y puede revelar tus intereses. Solo se puede importar en una edición que conozca todos los elementos.

El navegador guarda los ajustes, favoritos y colecciones en este dispositivo. Borrar sus datos elimina estos elementos. La copia de preferencias incluye los favoritos. Cada colección se exporta aparte. Los borradores se pierden al salir de Consultar.

## Local development

Use Node.js 26.13.0 and npm from the project root.

1. Install from the public lockfile with dependency scripts disabled.
2. Build the hosted reader in `dist/` with its offline cache and response headers.
3. Open `.kept/Noticias.html` or its identical copy `dist/Noticias.html` directly to read offline. The build creates both. Distribute that file alone and exclude it from hosted assets.

```sh
npm ci --ignore-scripts
npm run build
```

The [verification workflow](.github/workflows/verify.yml) exercises a packed [question guide library](packages/question-guides/README.md), the static app under local Workers emulation, and the standalone HTML file. Browser storage for local files can vary by browser and file location. Prefer a dedicated HTTPS origin for persistent use.

See [privacy and release boundaries](docs/security.md) before hosting. The repository has no production route or automatic deployment.
