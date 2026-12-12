# Contact verification

An ESM library for browser and Node applications. It uses [OpenPGP.js](https://github.com/openpgpjs/openpgpjs) for key generation, passphrase protection, signing, verification and encryption. There is no account, network, UI or persistence layer. Use a secure browser context with Web Crypto and Web Streams.

```ts
import {
  generateIdentity,
  unlock,
  verifyContact,
  encryptFor,
  decryptFrom,
} from "@shortpoet/contact-verification";

const keys = await generateIdentity(passphrase);
const me = await unlock(keys.privateKey, passphrase);
const peer = await verifyContact(publicKey, independentlyConfirmedFingerprint);
const message = await encryptFor(text, me, [peer, me.self]);
const reply = await decryptFrom(receivedMessage, me, peer);
```

Save only the protected private key in trusted local storage. Keep the passphrase separate. Discard the unlocked handle after use. Generated keys are version 6 Curve25519 keys. Public and protected private keys and messages use ASCII armor.

Use `fingerprint(publicKey)` to display the full primary fingerprint. Obtain the other person's fingerprint on a separate trusted channel, such as an in-person meeting. Passing the displayed value back automatically would trust a substituted key. Store the confirmed fingerprint against a stable contact identifier and call `verifyContact` with that pin on subsequent use. It rejects a different primary key. Never silently update a pin. A new primary key requires a fresh independent check. A valid signature establishes possession of a signing key and does not identify a human.

Supply the complete current list of verified contacts on each call. Include `me.self` explicitly if the sender needs access. Recipient key identifiers are visible. Verify the expected sender before reading a message. Decryption requires one valid signature from the supplied contact. The caller owns input bounds, replay checks, membership, revocation distribution and application context. Removing a recipient cannot recall a prior message.

To build independently, copy the directory without generated files, install with `npm install --ignore-scripts`, then run `npm pack`. Install that archive in the consumer. TypeScript and stream declarations are build dependencies only. The cryptographic library remains a runtime dependency. See the [OpenPGP.js license](https://github.com/openpgpjs/openpgpjs/blob/main/LICENSE) when distributing bundles.
