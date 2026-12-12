# Development delivery

Use the integrated reader checkout with Node.js 26.13.0 and npm at the project root. The [development target](../scripts/development/target.json) is one dedicated Worker and database on `noticias.marshmallowmeat.com`. Wrangler publishes the Worker and assets. The delivery command manages D1 and attaches the Custom Domain. Keep these resources out of any other deployment or Terraform configuration. Leave automatic deployment off.

Use synthetic data only. Stop on failures or warnings and investigate before proceeding. Keep a known working build and its corresponding source for rollback. Changes to the database must remain compatible with that build.

## Local checks

This step runs after: nothing. It requires no Cloudflare access.

1. Install the locked dependencies without package scripts.
2. Build the reader, including the offline cache.
3. Bundle the development Worker with a disposable D1 identifier. Check for `DB`, `ASSETS` and the HTTPS `APP_ORIGIN`.
4. Apply the migrations to a fresh local database and start Wrangler on loopback port 4197. Expect the hosted files and anonymous session verification to pass. The server and its local state are removed on exit.

```sh
npm ci --ignore-scripts
npm run build
npm run delivery -- dry-run
npm run delivery -- smoke
```

## Development account

This step runs after: local checks on the same build.

The authorized operator environment must supply `NOTICIAS_DEV_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` only for account operations. Use a token scoped to the development account with Workers Scripts Write and D1 Write, plus Zone Read for the dedicated zone. Keep both values out of files, builds and CI. The command checks the active zone's account, the Custom Domain in both directions and the database name. After uploading the Worker, it previews the first hostname attachment and refuses to overwrite DNS records or transfer another service’s hostname.

These remote steps have not been run twice. They require account access and the write operations change live development resources.

1. Check that the hostname has no Worker attached or belongs to the development Worker. The database may be absent on the first run.
2. Find or create the named D1 database. Expect a verified database name.

```sh
npm run delivery -- check
npm run delivery -- provision --development
```

## Deploy the development build

This step runs after: the account check and database provisioning.

The command repeats the resource checks, runs the bundle dry run, applies pending migrations and deploys. A hostname conflict leaves the uploaded Worker without a new domain. Expect the development hostname and a new version. A migration can succeed even if deployment fails. For a separate database update, `npm run delivery -- migrate --development` applies only the pending migrations after the same resource checks.

```sh
npm run delivery -- deploy --development
```

## Verify HTTPS

This step runs after: the development hostname and certificate are active. Use the build that should be serving. This contacts the live host and has not been run twice.

Expect the homepage and service worker to match the local build byte for byte, security headers to be present, the standalone HTML to return 404 and the anonymous session to return uncached JSON `null`. Check the offline restart in a browser separately.

The anonymous session returns before querying D1. It cannot confirm database access or migrations. The authenticated sharing check below exercises D1 reads and writes for accounts, membership and encrypted collections.

```sh
npm run delivery -- verify
```

## Check encrypted sharing

This step runs after: installing the locked dependencies for the reader build under test.

List the selection locally. Expect one test in `account-tests/sharing.spec.ts`. This opens no browser and sends no requests.

```sh
npm run delivery -- sharing --list
```

This step runs after: the local listing and HTTPS verification of the same development build, with Playwright Chromium installed.

Only the authorized development operator runs this command. It has not been run twice because it writes synthetic accounts, keys, a group and an encrypted collection to development. Signing out leaves those records in place. No Cloudflare credentials or personal accounts are needed.

Expect one passing test on `https://noticias.marshmallowmeat.com` covering virtual passkeys, fingerprint confirmation, encrypted sharing and denial after removal. The check blocks service workers and redirects. It does not exercise offline caching or real passkeys.

```sh
npm run delivery -- sharing --development
```

## Roll back the Worker

This step runs after: a failed update with a known working previous fully deployed version. It cannot undo the first deployment, DNS changes or database migrations. This live change has not been run twice.

Expect Wrangler to restore the previous fully deployed Worker version and its static assets. Repeat the HTTPS check against the restored build.

```sh
npm run delivery -- rollback --development
```
