import { maxCharacters, maxMegabytes, maxPages } from "./readDocument";

export const copy = {
  es: {
    title: "Consultar",
    intro:
      "Prepara una pregunta para tu asistente. Tú decides si la compartes.",
    choose: "Elige una guía",
    why: "¿Por qué me lo pregunta?",
    local:
      "Esta aplicación no envía tu texto. Al salir de esta sección se borra el borrador.",
    attach: "Abrir un documento",
    limits: `PDF con texto o TXT · Hasta ${maxMegabytes} MB y ${maxPages} páginas`,
    reading: "Leyendo en este dispositivo…",
    excerpt: "Texto del documento",
    check:
      "Revisa las cifras y el orden del texto. Quita los datos personales y deja solo las partes necesarias.",
    remove: "Quitar texto",
    next: "Preparar mi consulta",
    back: "Volver al borrador",
    replace:
      "Cambiaste el borrador. ¿Quieres reemplazar la consulta editada? Podrían reaparecer datos que quitaste. Revísala antes de copiar.",
    edit: "Revisa tu consulta",
    beforeCopy:
      "Quita los datos privados antes de copiar. El portapapeles puede sincronizarse con otros dispositivos. Si pegas el texto en otro servicio, podrá leerlo.",
    copy: "Copiar consulta",
    copied: "Consulta copiada. Puedes pegarla en el asistente que elijas.",
    copyFailed: "No se pudo copiar. Selecciona el texto y cópialo manualmente.",
    clear: "Borrar borrador",
    format: "Elige un PDF con texto o un archivo TXT.",
    large:
      "El documento supera el tamaño o el número de páginas admitido. Pega solo el fragmento que necesitas.",
    long: `El texto supera los ${maxCharacters.toLocaleString("es-ES")} caracteres. Pega solo el fragmento que necesitas.`,
    skipped:
      "Falta texto de estas páginas. Comprueba el original antes de copiar la consulta. Páginas omitidas",
    scan: "No hay texto legible. Esta guía no lee escaneos ni fotos. Escribe la parte que quieres consultar.",
    unreadable:
      "No se pudo leer este archivo. Prueba con un PDF sin contraseña o un TXT en UTF-8.",
  },
  en: {
    title: "Ask a question",
    intro:
      "Prepare a question for your assistant. You decide whether to share it.",
    choose: "Choose a guide",
    why: "Why ask this?",
    local:
      "This app never sends your text. Leaving this section clears your draft.",
    attach: "Open a document",
    limits: `Text PDF or TXT · Up to ${maxMegabytes} MB and ${maxPages} pages`,
    reading: "Reading on this device…",
    excerpt: "Document text",
    check:
      "Check figures and reading order. Remove personal details and keep only the passages you need.",
    remove: "Remove text",
    next: "Prepare my question",
    back: "Back to draft",
    replace:
      "You changed the draft. Replace your edited question? Details you removed may reappear. Review before copying.",
    edit: "Review your question",
    beforeCopy:
      "Remove private details before copying. Your clipboard may sync with other devices. If you paste the text into another service, that service can read it.",
    copy: "Copy question",
    copied: "Copied. You can paste the question into your preferred assistant.",
    copyFailed: "Copy failed. Select the text and copy it manually.",
    clear: "Clear draft",
    format: "Choose a PDF containing text or a TXT file.",
    large:
      "The file exceeds the size or page limit. Paste just the part you need.",
    long: `The text exceeds ${maxCharacters.toLocaleString("en-US")} characters. Paste just the part you need.`,
    skipped:
      "Some text may be missing. Check the original before copying your question. Pages skipped",
    scan: "No readable text found. This guide cannot read scans or photos. Type the part you want to ask about.",
    unreadable:
      "The file could not be read. Try an unprotected PDF or a UTF-8 text file.",
  },
};
