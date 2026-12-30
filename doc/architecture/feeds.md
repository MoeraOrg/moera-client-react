# Feeds, stories and notifications

A **feed** belongs to a node. A **story** is a feed item with its own ID, position and read status.
A story can publish a posting, report activity or carry a reminder. Several stories can refer to the
same [posting](postings.md), each with a different publication date. Use the story ID to change one
publication and the node and posting ID to change the content.

## Loading a window

[Feed state](../../src/state/feeds/state.ts) is keyed by node and feed name. General information, status
counters and the loaded stories arrive independently. The [reducer](../../src/state/feeds/reducer.ts)
orders stories by descending `moment`. The contiguous window includes `before` and excludes `after`.
Use these server positions as cursors, including for pinned stories.

1. [Page triggers](../../src/state/feeds/triggers.ts) request missing slices around the navigation anchor.
   With no anchor the initial window starts at the newest end. [FeedPage](../../src/ui/feed/FeedPage.tsx)
   requests more at either edge and preserves the reader's position as content shifts.
2. The [slice loaders](../../src/state/feeds/sagas.ts) resolve the node, fetch stories and fill in activity
   reactions and blocked operations. The same result action gives the posting reducer embedded content and
   the feed reducer the stories. Link and media loading follows that dispatch.
3. The feed reducer merges slices that extend either edge and keeps the others pending. Each extension
   can make another pending slice usable. Merged stories retain IDs in place of embedded entries.
   [Feed references](../../src/state/feeds/references.ts) protect postings in both lists.
4. `FeedPage` joins stories with cached postings, filtering out stories whose local posting ID has no content.
   [FeedPosting](../../src/ui/feed/story/FeedPosting.tsx) can use remote identifiers to find a cached
   original or copy when the story has no local posting ID.

An API, connection or resolution error during slice loading clears the loading flags. An empty feed becomes
unavailable, while a populated feed keeps its stories. `FEED_UNSET` resets the window. On `OWNER_SWITCH`
the reducer drops feed buckets outside the destination name and home key.

## Refresh and event delivery

The [event worker](node-api.md#live-updates) can deliver the same story under home and current roles.
Feed triggers ignore current-node story events at home. Incoming changes update stories within the window,
and the [posting reducer](../../src/state/postings/reducer.ts) reconciles publication references by story ID.
See the [story event tests](../../tests/events/story-triggers.test.ts).

A newer status at the head of a loaded feed gives events time to arrive before fetching missing stories.
On wake-up or when a periodic check detects expiring posting media, `feedsUpdateSaga` refreshes home feeds
and remote timelines. Each successful update replaces its interval, so deleted stories can disappear too.
The [refresh tests](../../tests/state/feeds/sagas.test.ts) cover private feeds and disconnected readers.

## Saving and removing publications

Favorites and read-later are home feeds. [Saving](../../src/state/postings/sagas.ts) asks home to republish a
local post or pick up a remote one. A successful request can precede its story event. The
[posting menu](../../src/ui/posting/PostingMenu.tsx) can query home for a copy, treating a missing copy as
an ordinary lookup miss. [Removal and reminder changes](../../src/state/stories/sagas.ts) target the individual
saved story. Outside Read Later the menu gets its ID and reminder preference from the home posting's feed
references. A successful change updates both the cached story and its reference.

The feed and [detail view](../../src/ui/detailedposting/DetailedPosting.tsx) show a
[Read Later badge](../../src/ui/story/ReadLaterBadge.tsx) only when the supplied story carries a reminder.
The badge shows the time since the original save and links to the saved story at its `moment`.
Without a `moment`, it shows a final reminder explaining that the post has left the list and omits the link.

Before deleting a home original, `postingDeleteSaga` fetches fresh feed references to catch pending saves.
With a saved reference, it makes the post private if needed before removing timeline and news publications.
Without a save it can delete the original. For a picked copy, removal acts on local publications.
Requests run sequentially. If a later deletion fails, earlier successful changes stand and the deleting flag
clears. See the [save](../../tests/state/postings/saved.test.ts) and
[partial deletion](../../tests/state/postings/deletion.test.ts) tests.

## Instants

An instant is a notification delivered as a story in the home `instant` feed. The
[instant type registry](../../src/ui/instant/instant-types.ts) connects story types to summaries, navigation
targets and button behavior. Feed ingestion uses the registry too, so button actions can run before rendering.

[Opening notifications](../../src/state/instants/sagas.ts) waits for status with a timeout, snapshots the
boundary for the indicator and marks stories viewed through the latest known moment. Reading a story is a
separate update. [Badge selectors](../../src/state/feeds/selectors.ts) choose between unread and unviewed
counts according to the user's setting. Check new types in the [instant tests](../../tests/ui/instant/).
