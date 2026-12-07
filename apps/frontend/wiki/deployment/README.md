# Deploy the frontend package

This package contains the Next.js catalogue, guest Buy now storefront, and protected admin catalogue tools. It targets Node.js/Next.js hosting, including Hostinger Node.js Web Apps. It does not convert the app into a Horizons project or publish it automatically.

## Create the ZIP

From the infrastructure repository:

```sh
npm --prefix apps/frontend run package:deploy
```

The result is `apps/frontend/output/jmintl-frontend-v<version>.zip`, using the version from `apps/frontend/package.json` (for example, `jmintl-frontend-v0.1.0.zip`). Packaging requires Node.js and the `zip` utility (available on macOS; install it on Linux if needed). The archive has `package.json` directly at its root. Local environments, installed dependencies, build output, infrastructure, and database data are excluded. Regenerate the ZIP after changing frontend source.

## Upload settings

Upload the ZIP as a Node.js web application, with these settings:

| Setting | Value |
| --- | --- |
| Framework | Next.js |
| Root directory | `.` |
| Node.js | 24 or 22 |
| Package manager | npm |
| Install command, if requested | `npm ci --include=dev` |
| Build command | `npm run build:hosting` |
| Output directory, if requested | `.next` |
| Start command | `npm start` |
| Entry file, if requested | `server.cjs` |

Build on the hosting server so native dependencies match its operating system. Both `npm run build` and `npm run build:hosting` use webpack and include standalone asset preparation. Hostinger documents that Next.js 16.3.3+ requires webpack on its older-glibc build hosts. The entry file binds to `0.0.0.0`, honors the provider's `PORT`, and starts the standalone server with its public assets and CSS.

If the log shows `GLIBC_2.29 not found` while loading native SWC, that line can be a warning before Next.js falls back to its WebAssembly compiler. Ensure the build command is `npm run build:hosting` (or `npm run build`), rather than a direct `next build` without `--webpack`. Use a fresh deployment from the updated ZIP. If it still fails, inspect the final error after the warning; a failed compiler download or another error needs its own diagnosis. See [Hostinger's compatibility guidance](https://www.hostinger.com/support/how-to-fix-next-js-16-turbopack-build-errors-on-hostinger/).

The package uses `next.config.mjs` so Node.js can load the configuration directly. This avoids the TypeScript configuration transpilation step that failed on the Hostinger WASM fallback path. When replacing an older deployment, upload the new archive as a fresh source; do not retain an old `next.config.ts` alongside it.

Set the values from `deployment.env.example` in the hosting dashboard:

```dotenv
HOSTINGER_SALES_CHANNEL_ID=scha_01M8CC1PGJ7MRRKEME6J5J2BXP
HOSTINGER_STORE_URL=https://jm-store.codeken.app
NODE_ENV=production
NPM_CONFIG_INCLUDE=dev
```

The channel is the existing custom storefront channel from ISSU-3. Use the deployment's own public HTTPS address for `HOSTINGER_STORE_URL`; for a preview, temporarily use its HTTPS preview address. The unfiltered shopping catalogue and checkout can run without a management token. Admin access and category filters require the MySQL setup below.

Keep `NODE_ENV=production` and set `NPM_CONFIG_INCLUDE=dev` so the installation step also includes TypeScript, Tailwind, and their build-time types. npm otherwise omits devDependencies in production mode. This can make Next.js ignore `tsconfig.json` path aliases and fail on every `@/` import. The ZIP also includes a public `.npmrc` with `include=dev` to supply the same install behavior. Standalone output still contains the traced runtime dependencies rather than the complete build toolchain.

For an already uploaded source, adding `NPM_CONFIG_INCLUDE=dev` in Hostinger and redeploying is sufficient for this installation issue; re-uploading is optional if the current source already has the `.mjs` configuration and webpack build fix. New ZIP uploads include the project-level setting automatically.

## Admin setup before deployment

ISSU-5 adds `/admin/login`, local categories, and product/price/stock management. Follow [admin management](../admin/README.md) for login configuration and account provisioning, and [migration management](../migrations/README.md) for MySQL schema setup and release commands. Set `ADMIN_ORIGIN` to the exact HTTPS origin where administrators sign in. Public catalogue fallback remains available if category storage fails.

The current app reads `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and `MYSQL_PASSWORD`; `DATABASE_URL` alone is not supported. For non-TLS `caching_sha2_password` authentication, also configure the trusted `MYSQL_SERVER_PUBLIC_KEY` PEM as described in [integration configuration](../integrations/README.md); the patched driver rejects unauthenticated RSA key retrieval. Use a reachable compatible MySQL 8.4 service and verify the hosting provider’s database settings. See [Hostinger database guidance](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/).

The database must be reachable from the deployed application; a MySQL service running on a workstation is not automatically accessible to a hosted app. Apply migrations and provision the first administrator through a private terminal before using the admin area. Source archives include migrations and separate admin/migration operating guides. Packaging does not run migrations, create accounts, or deploy changes.

From the extracted source package, with production environment variables supplied to the terminal, run this release setup before using admin:

```sh
npm ci --include=dev
npm run migration:status
npm run migration:run
npm run migration:check
npm run admin -- create --email admin@example.com
```

Create the administrator only on initial setup; use the documented reset command for an existing account. Passwords are entered through hidden prompts. If the host does not expose a suitable interactive terminal, run the operator command from a trusted machine with a secure connection to the same production database. Web-app environment settings are not automatically inherited by unrelated local terminals; supply the same connection settings privately there.

Migration status/check do not modify the database. MySQL DDL commits implicitly; a failed or interrupted migration can leave a partial schema and blocks automatic replay until reviewed recovery. Files must not contain their own transaction control or nontransactional commands. History without checksums requires reviewed `--adopt-legacy`; see the migration guide. The build and start commands do not automatically apply migrations or create accounts.

This version requires all MySQL migrations through `0013_application_environment.sql`; PostgreSQL data must be transferred using the migration guide. Migration 0003 provides multiple draft pictures. Migration 0003 preserves legacy pictures and per-picture uncertainty states while replacing the old single-picture storage. Apply it as a controlled release before using the updated admin screens; avoid mixing old/new admin versions while switching this schema. New products now stay private until an administrator explicitly confirms Publish product. Saved pictures attach individually after the Hostinger product is created; an attachment failure can leave a live product without a picture. See the admin guide for recovery.

Product picture selection accepts up to ten files per batch, transferred in separate requests, at up to 15 MiB per file, with Next.js configured for 16 MiB multipart Server Action bodies. Ensure any upstream body-size limit permits that request size. Files are handled server-side and saved to Hostinger; draft bytes reside privately in MySQL until confirmed publication attachment.

If local Docker logs report `Body exceeded 1 MB limit`, rebuild the frontend from the infrastructure repository with `docker compose up -d --build --no-deps frontend`. The local/development Compose files mount `src` and `public`, but `next.config.mjs` is copied into the image at build time. Restarting the old container alone does not pick up configuration changes. For a hosted deployment, rebuild and redeploy the updated source.

After setup, open `/admin/login` on the deployed HTTPS domain (for the configured store address, `https://jm-store.codeken.app/admin/login`). Check login/logout, product reads, and categories before making intentional live price/stock changes.

Hosting this custom application on Hostinger does not replace management API authentication. Public catalogue/checkout calls do not use a token; custom admin product, picture, price, and inventory operations require private `HOSTINGER_API_TOKEN` and `HOSTINGER_STORE_ID` settings.

## Startup connection logs

Each Node.js server instance checks MySQL, the public Hostinger sales-channel metadata, and the authenticated Hostinger product list at startup. Development, Docker, and standalone hosting use the same Next.js startup hook. Look for:

```text
[startup] MySQL: connected.
[startup] Hostinger storefront: connected.
[startup] Hostinger management: connected.
```

A failed check logs `connection check failed` with the relevant setting names, including when configuration is missing. Values, credentials, response bodies, and raw errors are never logged. Checks run in parallel using the existing database/API timeouts (roughly 15–20 seconds when a connection times out) and let the server continue on failure. They only read data; no migrations, uploads, product changes, or checkout creation run. The startup database pool remains available for normal requests.

These messages describe connectivity at that moment, not continuous health, applied migrations, payment readiness, or write permissions. Production builds do not run these probes. Rebuild/redeploy after adding this startup hook; local Docker requires `docker compose up -d --build --no-deps frontend`. Unused infrastructure services such as RabbitMQ are not probed by this application.

## Verify before changing the live domain

Check the preview's catalogue, images/styles, quantity/variant controls, and hosted checkout. Verify both `/checkout/success` and `/checkout/cancel`. The success page does not independently verify payment. Confirm products are published to the channel and that Hostinger's payment/shipping settings meet your needs. The package does not change those settings or place orders.

After preview acceptance, connect the intended domain through the hosting dashboard, set its final HTTPS return URL, and redeploy. No live hosting or DNS is changed by this repository's packaging command.

For a manual Node.js server, extract the archive, set the environment above, then run:

```sh
npm ci --include=dev
npm run build:hosting
npm start
```

Use your server's process manager and HTTPS proxy for persistent public hosting. Ordinary static file uploads to `public_html` cannot run this server-rendered application.

Hostinger documents [Node.js application uploads and supported plans](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) and [redeployment](https://www.hostinger.com/support/how-to-redeploy-a-node-js-application/).

## Dependency status

The clean package installation reported security advisories for the existing locked Next.js 16.3.4, including a [critical ImageResponse advisory](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j). Packaging preserves the existing dependency versions. Review `npm audit` and update affected dependencies before public deployment; this packaging task does not establish whether each advisory's exploit conditions apply to the storefront.

## Application test mode

`APP_ENV` is read by the server at runtime. Only **`APP_ENV=production`** selects production records. An omitted value, `test`, `development`, a typo or different capitalization selects test mode. `NODE_ENV=production` still controls the optimized Node/Next build and cookie security; it does not select production data. Keep `APP_ENV=test` for previews, including previews using the same Hostinger store.

Apply migration `0013_application_environment.sql` through the existing migration manager before running this release. Take a backup and review existing `[TEST]` names / `TEST-` SKUs first. The migration classifies recognized test catalogue records and drafts, preserves unmarked legacy records as production, and freezes ownership. Existing unprefixed SKUs under a marked test product receive a bounded `TEST-<old SKU>-<variant UUID>` identifier and need synchronization review. It does not rewrite immutable inventory or order audit events. Inspect `migration:diagnose` after any interrupted DDL; never edit an applied migration or clear failed history to retry.

After applying the migration, configure `APP_ENV` in the deployment dashboard and restart/redeploy the app. The app shows a test banner for test mode. Test and production catalogue records, drafts, categories, images and checkout requests are scoped separately. Switching the variable does not promote test products. Names and SKUs are enforced on the server as well as in forms, and Hostinger linking/adoption rejects products from the other scope.

The database migration and release have not been applied to the cloud automatically. Plan the schema update and app rollout together; the previous app does not populate the new classification fields.
