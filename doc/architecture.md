# Moera web client architecture

Moera is a social network of independently addressed nodes. This React and TypeScript client lets readers
visit blogs, follow feeds and join discussions. A connected user publishes and manages an account through
a **home node**. Opening another blog changes the **current node** while keeping the home connection.
A discussion can belong to a third node when the reader opens a copy of a posting.

The browser runs the UI and coordinates requests. Nodes store publications, relationships and drafts.
A naming server maps registered names to node addresses. A configured search node answers queries and
supplies recommendations. The client can also run inside an Android host.

## Opening a remote timeline

Consider a reader signed in at one node who opens `/@alice/~/timeline` on the web client.

1. [Startup](../src/index.tsx) dispatches `BOOT`. The [navigation sagas](../src/state/navigation/sagas.ts)
   restore the home connection, parse the URL and resolve `alice_0` because the URL omits the node address.
2. `OWNER_SWITCH` sets Alice's node as current. The [timeline route](../src/location/timeline.ts) produces
   `GO_TO_PAGE`. The [feed triggers](../src/state/feeds/triggers.ts) check which data is missing.
3. A [feed saga](../src/state/feeds/sagas.ts) requests a slice from Alice's node through the
   [Node API](architecture/node-api.md). One result action updates both the ordered stories and the shared
   posting cache. Follow-up requests can now reuse postings from anywhere in the slice.
4. [FeedPage](../src/ui/feed/FeedPage.tsx) renders the stories and requests more as the reader scrolls.
   [Node events](../src/ui/events/EventsFrontend.tsx) enter the same Redux store as UI actions, so a new story
   can update the open timeline without reloading the page.

## Where to make changes

| Area | Start here | Chapter |
| --- | --- | --- |
| Startup, accounts, settings and browser caches | [Storage](../src/storage/) | [Runtime](architecture/runtime.md) |
| Actions, effects and concurrency | [Store wiring](../src/state/store.ts) | [State](architecture/state.md) |
| Routes, pages, dialogs and direction | [App](../src/ui/App.tsx) | [Navigation and UI](architecture/navigation.md) |
| Protocol, credentials and live updates | [API](../src/api/) | [Node API and events](architecture/node-api.md) |
| Search, relationships and permissions | [Node cards](../src/state/nodecards/) | [People](architecture/people.md) |
| Stories, saved feeds and notifications | [Feeds](../src/state/feeds/) | [Feeds](architecture/feeds.md) |
| Posting identity, links and eviction | [Postings](../src/state/postings/) | [Cache](architecture/postings.md) |
| Editors, drafts, uploads and HTML | [Compose](../src/state/compose/) | [Content](architecture/content.md) |

## Boundaries to preserve

- Carry the node with each posting ID. The same ID can refer to different content on different nodes.
- Keep the publication of a posting in a feed separate from the posting itself. Removing a story can leave
  other publications and the original intact.
- Keep request state in the feature that can handle a late result or a failure. Dispatching an action starts
  work without waiting for its network effects.
- Validate API data at the protocol boundary and sanitize entry HTML before rendering it.

For setup and check commands see the [README](../README.md). [Tests](../tests/) follow the source tree by area.
