# Encrypted collections

## Compartir por archivo

1. Abre **Colecciones → Compartir con cifrado** en un navegador de confianza. Crea una clave con una frase larga, única y difícil de adivinar. Guarda la frase fuera del navegador. Usa **Bloquear** cuando acabes.
2. Intercambia solo los archivos de clave pública (`contacto.asc`). Asigna un nombre local a cada contacto. Abre su clave y pide que te lea **Mi huella** en persona o por una llamada a un número que ya conocías. Introduce la huella completa recibida por esa vía. No copies la que aparece junto al botón. La otra persona debe hacer lo mismo con tu clave.
3. Elige **Buscar colecciones locales** y revisa los identificadores que vas a compartir. Comprueba el contacto y pulsa **Cifrar y descargar**. Entrega `coleccion.asc` al destinatario. El archivo solo se cifra para esa persona. Conserva tu original.
4. Para leer un envío, escribe el nombre local del remitente, abre el contacto guardado y selecciona el archivo cifrado. Comprueba la huella y el contenido antes de guardar una copia local. La edición debe conocer los títulos y las guías.

Si cambia una huella, detente. No uses un nombre distinto para saltar la advertencia. Averigua por otra vía qué pasó. La aplicación no sustituye claves guardadas. Una firma comprueba una clave, no quién tiene el dispositivo ni la veracidad de un mensaje.

## En un grupo

En la edición con cuentas, inicia sesión y pulsa **Consultar mi cuenta**. Publica tu clave pública una sola vez y vuelve a consultar tu cuenta. Para enviar, cada miembro debe publicar la suya. Puedes leer mensajes anteriores mientras esperas. Abre el grupo, confirma por otra vía la cuenta y la huella de cada persona y revisa la lista completa antes de enviar. Cada envío crea una copia nueva para todos, incluido el remitente. Si cambia el grupo, vuelve a abrirlo. Para leer un envío debes conocer la clave de quien lo firmó.

## Loss, privacy and recovery

- Each browser profile and origin keeps one passphrase-protected private key. Local file storage can depend on the browser and path. Keep this profile private. Neither the passphrase alone nor account recovery can reconstruct a lost key. This trial has no key backup, replacement or escrow. Clearing browser data also removes pins. A different device must establish trust separately and cannot open earlier copies without the original key.
- Collection names, saved selections, contact labels and public keys are readable locally. Only the reviewed public IDs and selection version go in a file message. Documents, local names, question drafts and excerpts stay out. The ordinary JSON export remains readable by anyone with a copy.
- OpenPGP recipient key identifiers, size and timing can reveal relationships. The group service also sees membership, public keys, sender and record metadata. The signed group payload binds the selection to its sender, group, collection ID and version. Access control and rejection of stale group revisions depend on the service. Earlier signed messages can be replayed. Signing does not prove freshness.
- Removing someone affects future group encryption. It cannot erase earlier copies, prevent forwarding or disable independent file exchange. Anyone with the private key and passphrase may read prior ciphertext for that key. A malicious build, browser extension or compromised device can see unlocked data or alter saved pins.

See the [contact verification package](../packages/contact-verification/README.md) for the independent API.
