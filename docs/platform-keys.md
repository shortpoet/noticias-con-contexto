# Can platform passkeys help recover encrypted settings?

**Worth testing on real devices.** [WebKit added support for the WebAuthn pseudo-random function (PRF) extension in Safari 18](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/), released alongside iOS 18. A compatible credential can provide a secret for local encryption. A successful sign-in alone proves neither access to that secret nor the ability to decrypt a previous backup.

## Browser check

For local development, use Node.js from the project root. The [diagnostic](../tools/platform-capabilities/serve.mjs) runs from source, separately from the reader. It requires no build, account, keys or package installation.

1. Start the loopback server.

   ```sh
   node "$PWD/tools/platform-capabilities/serve.mjs"
   ```

2. Open the printed address on the same computer. Check that **Secure context** says **Yes**. Browsers ordinarily treat [loopback addresses as trustworthy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Public deployments need HTTPS.
3. Read **Browser reports PRF support**. Stop the server with Ctrl+C.

The page reads only the browser's [WebAuthn capability report](https://www.w3.org/TR/webauthn-3/#sctn-getClientCapabilities) via `PublicKeyCredential.getClientCapabilities()`. It displays the result locally and never requests a credential, persists a report or sends results back to the server.

| Result | Interpretation |
| --- | --- |
| Yes | The client advertises `extension:prf`. The authenticator or provider can still omit it. |
| No | The client explicitly reports that the extension is unavailable. |
| Unknown | The browser omitted the entry, lacked the API or could not complete the check. |

## Recovery boundary

[Apple describes iCloud Keychain sync and recovery](https://support.apple.com/guide/iphone/passwords-devices-iph82d6721b2/27/ios/27). Another trusted device is convenient. Even after losing all devices, a configured recovery contact or Apple's protected recovery process may help restore the keychain. A different passkey provider can have different recovery rules.

The missing proof is a **real restoration**. A separately authorized trial would need to unlock synthetic encrypted settings on the original device, a second device and a replacement after account recovery. Verify that a newly created, unrelated passkey cannot unlock those settings. Check each supported provider and browser, including the installed web app. Playwright WebKit cannot stand in for iCloud Keychain on Safari.

Without a proven unlock path, keep preferences local. Never send PRF output to a server or enable plaintext sync as a fallback. A compromised web deployment or [injected script](https://www.w3.org/TR/webcrypto/#security-considerations) could read data after the user unlocks it. Protecting the delivered application remains necessary even if the server stores only ciphertext.
