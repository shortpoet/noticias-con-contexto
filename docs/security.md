# Privacy and release boundaries

## What leaves the device

| Action | What happens |
| --- | --- |
| Open the standalone HTML | The file includes its scripts, illustrations, fonts, PDF worker and catalog. Reading needs no network. |
| Open the hosted edition | The browser requests public assets. The host sees request metadata such as network address, time and paths. A partial cache or first visit can expose which assets load. The reader has no analytics endpoint. |
| Save, filter or organize | Browser storage contains readable preferences, bookmark IDs and locally named collections. A person with that browser profile may see them. Clearing storage or eviction can remove them. |
| Prepare a question | The app reads the selected file locally. It only extracts text. It cannot detect every missing line, malicious instruction or wrong number. Scans, encrypted PDFs and files above the displayed limits need a manually selected excerpt. |
| Copy, export or follow a link | The clipboard and Downloads folder may sync. A receiving provider or publisher applies its own policies. A JSON file is readable by anyone with a copy. No recall is possible. |

A guide is a writing aid. It cannot establish that an answer is accurate or that a person is genuine. Never rely on the app to authorize payments. Browser extensions, device backups, shared profiles and compromised devices are outside the app’s control. Treat untrusted documents cautiously.

## Serving the edition

Use a dedicated origin. The [static preview](../wrangler.jsonc) serves the generated `dist/` directory with its [headers](../vite.config.ts) and excludes the standalone HTML. The [development deployment](development.md) also runs a Worker for `/api/*` with its own D1 database. The browser service worker caches only the public edition. Platform request and security metadata can still exist. Verify account settings, processors, retention, costs and user notices before exposing a route. This project makes no compliance certification.

The worker caches a full revision with SHA-256 subresource integrity checks. It requests the home page at its canonical path so an offline navigation receives a direct response. A failed installation leaves the previous worker in place. After a successful update, close all open reader tabs and reopen to use the new revision. Test offline reload after installation. Service worker storage is best effort.

An integrity check can detect a broken update. An attacker controlling the origin could also replace the worker, page and hashes. Avoid HTML rewrites, third-party scripts and injected analytics. Confirm delivered bytes and headers on the actual host. Keep the standalone file as an independent fallback from a trusted build.

## Release policy

Verification uses read-only repository access, pinned actions and no production credentials. It builds from the lockfile and tests with synthetic documents. The workflow cannot publish a release. Keep operator files outside the source and generated directories. Every value sent to browser code, including build-time variables, is public.

Before a hosted release, independently review the actual revision, verify the intended signer and artifact digest, gate promotion separately, and retain the last known working artifact for rollback. A future release workflow must restrict credentials to that step and origin. Exercise rollback without clearing reader data. An unsigned local build is for evaluation.

The optional [account Worker](accounts.md) supports passkey sign-in, group membership and encrypted collection storage on a dedicated origin. Its database sees account and group identifiers, roles, public keys, recipient metadata and ciphertext. Reading locally needs none of these. Keep private documents, drafts, private keys and readable collections off the service. Verify contacts independently and use only synthetic data for development. A passkey proves access to the account. It cannot establish who is asking you to act or restore a lost decryption key. See [platform key experiments](platform-keys.md) for the limits of a browser capability report.
