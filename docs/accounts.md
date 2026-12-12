# Optional accounts and private groups

Reading, bookmarks, preferences and document work stay available without signing in. The standalone file has no account service. The hosted account panel takes one prop, `lang` (Spanish or English). Registration creates a new account with a discoverable passkey. Choose **Sign in** to return to that account. Losing the passkey can mean losing access. Signing in does not restore a private sharing key or verify a contact.

Tabs open to the same hosted reader in one browser profile share a session. When you sign in, switch accounts or sign out in one tab, the others clear the previous group roster, messages and decrypted group preview, then check the current session. Signing out leaves local collections and independent file exchange available. It does not sign you out on other devices.

Create a group or enter a code from its owner. Send codes privately. The first eligible account to redeem a code receives the chosen role. Use **Refresh** after changes by another member. Compare a contact's entire public key fingerprint through an independent trusted channel before sharing. Stop on an unexpected change. Removing someone blocks further group access and invalidates pending invitations. It cannot erase previously downloaded data.

## Serving the API

Configure [the Worker](../worker/index.ts) for `/api/*` on a dedicated HTTPS origin. Set `APP_ORIGIN` to that exact origin without a trailing slash, `DB` to a D1 database initialized with [the account migration](../migrations/0001_accounts.sql), and `ASSETS` to the public edition. Keep API paths outside the asset manifest and all caches. The Worker passes other requests to the asset binding. The local account test uses a separate loopback configuration.

Use the [account client](../src/account/client.ts) and [response types](../src/account/contracts.ts). Successful registration, sign-in and sign-out trigger a local `accountchange` event and a `BroadcastChannel` notification to other tabs. A session refresh that detects a different user or a lost session does the same. The notification carries no account data. Each receiving tab emits its own `accountchange` event and the account panel fetches the session again.

Public key publication attempts and successful group or membership changes trigger the local event only. Refresh group state before sharing. Treat identifiers, public key user IDs, membership, message sizes and activity as metadata visible to the service. Publish only a public key made for sharing. Never send private keys, passphrases, documents, drafts or readable selections to the API.

All routes below use the `/api/` prefix. POST requests require the exact Origin, `X-Reader: 1` and a JSON body of at most 256 KiB. Send `{}` when there are no fields. Responses use JSON and `Cache-Control: no-store`. No cross-origin API access is enabled.

| Request                                    | Request body and result                                                                                                                                                                                    |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET `session`                              | Returns `null` with status 200 when signed out. Otherwise returns user ID, public key, fingerprint and group roles.                                                                                        |
| POST `register/options` or `login/options` | Returns WebAuthn options and sets a three-minute ceremony cookie.                                                                                                                                          |
| POST `register/verify` or `login/verify`   | Accepts the matching browser credential response. Returns `null` and replaces the session cookie.                                                                                                          |
| POST `logout`                              | Revokes this browser session and clears its cookie.                                                                                                                                                        |
| POST `key`                                 | Takes `publicKey` in OpenPGP armor, up to 32,768 characters. Only the first publication succeeds. A second attempt returns 409.                                                                            |
| POST `groups`                              | Creates a group and makes the caller its first owner. Returns `{id}`.                                                                                                                                      |
| POST `groups/{id}/invite`                  | Owners send `role` set to `reader` or `editor`. Returns a one-use token and expiry in Unix seconds. The token lasts 15 minutes.                                                                            |
| POST `join`                                | Takes `token` and returns `{id}`. Existing members cannot redeem it to change roles.                                                                                                                       |
| POST `groups/{id}/member`                  | Owners send `userId` and `role` to assign a role or `null` to remove a member. Promote another owner before removing or demoting the last one.                                                             |
| GET `groups/{id}`                          | Members receive the group revision, current member roles and public keys, and encrypted collections including sender and version.                                                                          |
| POST `groups/{id}/save`                    | Owners and editors send collection UUID `id`, expected `version` (zero to create), group `revision` and armored `ciphertext` up to 200,000 characters. Returns the stored collection with its new version. |

[SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server) verifies the single-use challenge, configured origin, relying party hostname and user verification. D1 stores the public credential and counter. The opaque, host-only session cookie uses Secure, HttpOnly, SameSite Strict and Path /. Sessions expire after eight hours. D1 stores digests of the cookie secrets and invitation tokens. Private operations check the session and current permissions in database statements. Database sessions for read replication are unused.

Every recipient must have a distinct encryption key, including the sender. Encrypt for the whole current roster with version 6 OpenPGP keys. The server checks the outer encrypted packet structure and visible encryption subkey fingerprints. Only the receiving client can check actual decryption, signature, sender trust and payload binding. A new member may see older ciphertext without being able to decrypt it. A removed sender may no longer be verifiable from the current group.

On failure, check for malformed input (400), missing authentication (401), denied access (403), or a conflict such as an expired invitation, changed roster or stale version (409). Refresh and verify recipients again before encrypting a replacement. Never retry a stale message against a new revision. The service has no recovery escrow, content moderation or production abuse controls. Use synthetic data for development.

## Local verification

With project dependencies and Playwright Chromium installed, run `npm run build` and then `npm run test:account`. The suite serves the built reader and applies migrations to local D1. It runs an in-memory database check and two browser scenarios on localhost port 4391 with virtual authenticators. The sharing scenario checks a signed replacement, rejects stale content and verifies that signing out in the same tab or another tab clears group data. The test needs no cloud credentials. It cannot establish real-device passkey sync, recovery or deployed HTTPS behavior.
