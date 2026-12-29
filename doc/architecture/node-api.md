# Node API and events

## Addressing a node

[Relative names](../../src/util/rel-node-name.ts) resolve the [node roles](../architecture.md) at the point
of use. `REL_CURRENT`, `REL_HOME` and `REL_SEARCH` use the caller's [context](state.md#what-dispatch-does)
or the store. Capture the concrete name or URL before an asynchronous operation if its result must stay
attached to the original node across navigation.

Node identifier fields in the API use expanded registered names, including the generation. Apply
[`NodeName.expand`](../../src/api/node-name.ts) when extracting names from URLs, searches or text. For example,
`alice` becomes `alice_0`. An unnamed node can be addressed by its root URL. Keep URLs separate from registered names.

[`selectApi`](../../src/api/node/call.ts) prefers the current root even when the same node is also home. Otherwise
it uses the connected home root, accepts a direct HTTP(S) location, or resolves a remote registered name.
The [naming sagas](../../src/state/naming/sagas.ts) consult the cache for the configured naming server, share
concurrent [JSON-RPC lookups](../../src/api/naming/sagas.ts) of the same name and persist successful resolutions.
A missing address fails the node call before sending it. The
[routing tests](../../tests/api/select-api.test.ts) cover overlapping roles and disconnected home requests.

## Contracts and responses

Feature sagas call the generated [`Node` methods](../../src/api/node/api-sagas.ts). Each method supplies the
endpoint, authorization mode and expected response schema to [`callApi`](../../src/api/node/call.ts).
For a protocol change, regenerate the node and event types, schemas, methods and actions from their YAML
definitions with the [generator](../../js-moera-api/jsmoeraapi.py). The
[schema compiler](../../src/api/api-schemas-compile.mjs) builds the runtime validators for nodes, events and naming.

For JSON responses, [a worker pool](../../src/api/node/safe.ts) runs [`safeValidate`](../../src/safe/index.ts)
before the caller receives the result. For methods that request body decoding, it also parses and validates
embedded bodies. When adding a container of entries, extend the decoder's traversal as well as the schema.
The [linked posting test](../../tests/linked-postings-api.test.ts) exercises this through a nested feed response.

## Authorization and retries

[Signing in](../../src/state/home/connect.ts) exchanges credentials for a token and stores the connection.
[Token lookup](../../src/state/node/selectors.ts) uses the destination's root location. Public calls omit
authorization. Other calls can supply an explicit token or request automatic selection, which prefers a matching
token and otherwise uses a valid carte, a time-limited credential issued by home for use at other nodes.

Two layers can repeat a request.

- [`fetcher`](../../src/api/fetcher.ts) uses Fetch or, for upload progress, XMLHttpRequest. It retries transport
  failures with increasing timeouts. A POST without an `Idempotency-Key` gets one transport attempt. HTTP error
  responses go straight back to the caller.
- `callApi` can independently repeat a call after an unreadable successful response or a carte error, even for an
  unkeyed POST. A missing carte for a connected, named home and a rejected carte share one renewal attempt per
  call. [`CARTES_LOADED`](../../src/state/cartes/sagas.ts) signals completion even if renewal failed.

Local and remote posting and comment creation [reuse the same key](../../tests/api/idempotency.test.ts) throughout
these retries. A [composer](content.md) retrying the same submission across separate calls must pass its key again.

For ordinary API errors, the caller's `errorFilter` selects codes to handle as `NodeApiError`. Unexpected errors
and invalid responses become `NodeError`. Rate limits carry a retry time for the feature to handle. Invalid
authentication triggers [connection cleanup and a prompt to reconnect](../../src/state/error/sagas.ts).

## Live updates

[`EventsFrontend`](../../src/ui/events/EventsFrontend.tsx) sends the desired home, current and
[receiver](../../src/state/receiver/selectors.ts) subscriptions to a dedicated worker. A remote discussion
or reactions dialog can need events from a node other than the one displaying the posting.
[`EventsConnections`](../../src/events/EventsConnections.ts) shares one STOMP connection across roles with the
same node name or endpoint. [Changing roles](../../tests/events/connections.test.ts) can preserve the socket.

[`EventsBackend`](../../src/events/EventsBackend.ts) validates each packet and event. It filters echoes using the
HTTP client ID, with [exceptions](../../src/api/events/self-events.ts) for updates the initiating client also
needs. It sends one action per distinct role, such as `EVENT_HOME_STORY_ADDED`, with the source node attached.
The frontend dispatches these actions to Redux. Consumers must account for a node serving multiple roles.

On [reconnection](../../tests/events/reconnect.test.ts), the worker subscribes with the last known queue cursor.
It can start with the server's cursor before any event arrives. Missing pings trigger a restart, and callbacks
from superseded sockets are ignored. A server gap marker or prolonged home inactivity can request a throttled
`WAKE_UP`. This lets [feed](feeds.md#refresh-and-event-delivery) and
[discussion](../../src/state/detailedposting/triggers.ts) triggers refresh state when replay may be incomplete.
