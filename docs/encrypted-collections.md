# Encrypted collections

## Compartir por archivo

1. Abre **Colecciones → Compartir con cifrado** en un navegador de confianza. Crea una clave con una frase larga, única y difícil de adivinar. Guarda la frase fuera del navegador. Usa **Bloquear** cuando acabes.
2. Intercambia solo los archivos de clave pública (`contacto.asc`). Asigna un nombre local a cada contacto. Abre su clave y pide que te lea **Mi huella** en persona o por una llamada a un número que ya conocías. Introduce la huella completa recibida por esa vía. No copies la que aparece junto al botón. La otra persona debe hacer lo mismo con tu clave.
3. Elige **Buscar colecciones locales** y revisa los identificadores que vas a compartir. Comprueba el contacto y pulsa **Cifrar y descargar**. Entrega `coleccion.asc` al destinatario. El archivo solo se cifra para esa persona. Conserva tu original.
4. Para leer un envío, escribe el nombre local del remitente, abre el contacto guardado y selecciona el archivo cifrado. Comprueba la huella y el contenido antes de guardar una copia local. La edición debe conocer los títulos y las guías.

Si cambia una huella, detente. No uses un nombre distinto para saltar la advertencia. Averigua por otra vía qué pasó. La aplicación no sustituye claves guardadas. Una firma comprueba una clave, no quién tiene el dispositivo ni la veracidad de un mensaje.

## En un grupo

Inicia sesión en la edición con cuentas y pulsa **Consultar mi cuenta**. Publica tu clave pública una sola vez y vuelve a consultar tu cuenta. Pulsa **Abrir grupo** y confirma por otra vía la cuenta y la huella completa de cada persona. Mientras falte una clave, puedes abrir envíos anteriores cifrados para ti si ya verificaste la huella del remitente.

Los propietarios y editores pueden crear envíos. Solo quien hizo un envío puede reemplazarlo. Los demás propietarios y editores pueden crear uno nuevo. Los lectores solo pueden abrirlos y guardar copias locales. Para enviar, verifica las claves de todos los miembros, elige **Buscar colecciones locales** y pulsa **Revisar** junto a la colección. Comprueba los identificadores y la lista de destinatarios, que te incluye a ti.

- **Crear un envío independiente.** Pulsa **Aprobar destinatarios y enviar cifrado**. Los envíos anteriores se conservan.
- **Reemplazar un envío del grupo.** Solo puedes reemplazar un envío que hiciste tú. Pulsa **Abrir envío de** y revisa el contenido firmado. Comprueba el identificador y la versión del envío que vas a sustituir. Pulsa **Aprobar destinatarios y reemplazar envío** para publicar la selección local como la siguiente versión del mismo envío. Las copias que otras personas ya guardaron no cambian.

Si alguien cambia el grupo o reemplaza el envío antes que tú, el servicio rechaza la actualización. Pulsa **Abrir grupo** de nuevo, comprueba los destinatarios y abre la versión actual antes de decidir si quieres reemplazarla.

Al abrir un envío, el lector verifica la firma y vuelve a consultar el grupo. Si la versión guardada cambió o los datos firmados no coinciden con el registro actual, no muestra el contenido. Si el servicio devuelve el registro anterior completo con su versión y su firma válida en ambas consultas, el lector no puede detectar ese retroceso.

## Loss, privacy and recovery

- Each browser profile and origin keeps one passphrase-protected private key. Local file storage can depend on the browser and path. Keep this profile private. Neither the passphrase alone nor account recovery can reconstruct a lost key. This trial has no key backup, replacement or escrow. Clearing browser data also removes pins. A different device must establish trust separately and cannot open earlier copies without the original key.
- Collection names, saved selections, contact labels and public keys are readable locally. Only the reviewed public IDs and selection version go in a file message. Documents, local names, question drafts and excerpts stay out. The ordinary JSON export remains readable by anyone with a copy.
- OpenPGP recipient key identifiers, size and timing can reveal relationships. The group service also sees membership, public keys, sender and record metadata. The signed group payload binds the selection to its sender, group, collection ID and version. On open, the reader checks the cached record against a fresh group response. It rejects stale records and older ciphertext presented under a newer version. A service that replays the entire earlier record on both reads can still present a valid older signature.
- Removing someone affects future group encryption. It cannot erase earlier copies, prevent forwarding or disable independent file exchange. Anyone with the private key and passphrase may read prior ciphertext for that key. A malicious build, browser extension or compromised device can see unlocked data or alter saved pins.

See the [contact verification package](../packages/contact-verification/README.md) for the independent API.
