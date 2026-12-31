# Client runtime

## Starting a session

[Webpack](../../webpack.config.js) builds [index.html](../../src/index.html) and its
[TypeScript entry point](../../src/index.tsx). The entry point installs the overlay manager, creates the
[Redux store](state.md) and dispatches `BOOT` before mounting React. It waits for the document stylesheet
and checks the [language](navigation.md#language-and-direction) again because settings can change during startup.

`BOOT` also runs after a successful [login](../../src/state/home/connect.ts) or a change of active account.
The root reducer starts from branch defaults and applies any initial state supplied by the caller.
[`bootSaga`](../../src/state/navigation/sagas.ts) clears the settings conversion cache, restores stored data
through actions and starts [navigation](navigation.md) using the explicit target or the document URL.

Three signals have different meanings.

- [`HOME_READY`](../../src/state/home/triggers.ts) allows work that needs to know whether a home connection
  exists. It can fire for a disconnected user. A stored owner name lets the client proceed while verification
  runs. Check `isConnectedToHome` separately for operations requiring a token.
- [`NODE_READY`](../../src/state/node/triggers.ts) concerns the current destination. A supplied name can make
  it ready immediately. With only a root URL, [owner loading](../../src/state/node/sagas.ts) calls `whoAmI`
  first. Global navigation can also finish without a node.
- [`POST_INIT`](../../src/state/pulse/sagas.ts) follows a quiet interval in dispatch activity. It defers work
  such as loading notifications. Network requests may still be outstanding. The same module emits periodic
  pulses for maintenance. [Event recovery](node-api.md#live-updates) can also trigger `WAKE_UP`.

## What survives a reload

[Storage](../../src/storage/storage.ts) translates between Redux actions and
[local storage records](../../src/storage/data.ts). [Access](../../src/storage/access.ts) chooses their scope.

| Scope | Stored data |
| --- | --- |
| Client origin | Known home roots, active root and anonymous display name |
| Home URL | Login, token, permissions, cartes, features, preferences, hidden users and remote media metadata |
| Naming server | Recently cached name resolutions, shared by accounts using that server |

Deleting the active root removes its client data and remote media records, selects another saved root if
available and boots again. Visiting a different blog only switches the current node. Feed slices and the
[posting cache](postings.md) stay in memory and start fresh on boot.

The browser can read the stored credentials as JSON. Treat these records as sensitive. Malformed JSON reads
as missing data. Writes across keys are separate, so a failed write can leave a partial update.

## Settings ownership

[Client metadata](../../src/api/settings.ts) supplies types, defaults and scopes. Home supplies the node
settings schema and values. Use [settings selectors](../../src/state/settings/selectors.ts) for typed values.
The [settings sagas](../../src/state/settings/sagas.ts) combine stored preferences with fresh values from home
and the Android host. Device settings stay local, mobile settings go to Android and other edits go to home
when connected. These writes run in sequence and have no shared rollback.

[Home events](../../src/state/settings/triggers.ts) refresh values and can flag a conflict on the active tab.
Only an explicit local language change can add an email language to the update. This prevents devices with
different preferred languages from overwriting one another on load. See the
[settings tests](../../tests/state/settings/sagas.test.ts).

## Production assets and updates

The [build](../../package.json) runs type checking and linting before Webpack bundles the client.
The `@typescript/native` alias supplies TypeScript 7's `tsc` for [type checking](../../tsconfig.json).
The `typescript` alias provides the TypeScript 6 API required by [typescript-eslint](../../eslint.config.mjs).
[Babel](../../babel.config.js) strips the types when Webpack generates JavaScript.

The [production script](../../deploy-production) uploads the static build to a versioned S3 path, selects
that path as the CloudFront origin and requests invalidation. The [edge handler](../../aws/universalUrl.js)
routes root and universal URLs to `index.html`. For a link with an explicit node host it can instead redirect
crawlers and unsupported browsers to the node's page. Keep these routes aligned with
[client URL parsing](navigation.md#from-url-to-page-and-back).

The [service worker](../../src/service-worker.ts) is a separate production entry. Workbox serves cached
responses while revalidating the app shell, static files, emoji and selected media. Navigations to `/` and
`/@…` share one shell key. Public media use the final URL segment. Private media keys omit `auth` and expire
after three hours. These caches have a separate lifetime from account storage. Keep
[video and range requests](../../tests/sw/service-worker.test.ts) on the browser's streaming path.

The [frontend](../../src/sw/ServiceWorkerFrontend.ts) reloads on a client cache update broadcast during the
first five seconds. For long-running sessions the [refresh saga](../../src/state/refresh/sagas.ts) compares
`BUILD.txt` with the [build number](../../config/build-number.js) compiled into the client on wake-up and
every half hour. It prompts on a changed build and ignores failed checks.
