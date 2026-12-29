# People, discovery and access

## Finding a node

[Search](../../src/state/search/sagas.ts) queries the configured search node. Hashtag results use a moment
cursor, while text and people results use page numbers. The [search reducer](../../src/state/search/reducer.ts)
stores sanitized entry previews separately from the [posting cache](postings.md). Search history belongs to
home. A failed history write leaves the results usable.

[Contact suggestions](../../src/state/contacts/sagas.ts) combine a naming lookup with suggestions from the
search node. Recently visited nodes come from home. [Explore](../../src/state/explore/sagas.ts) also uses
the search node for activity, trending posts and discussions. Its recommendations are separate from the
paginated [explore feed](feeds.md).

## Reading and changing relationships

[Node cards](../../src/state/nodecards/sagas.ts) share per-node data across views. They load profile details,
counts and relationships independently. A subscription describes what the home user follows. A subscriber
follows the home user. Friend group membership is directional too, so the card queries both nodes.
The [People page](../../src/state/people/triggers.ts) loads lists for the active tab and refreshes or
invalidates counts as subscriptions change.

[Changing a friendship](../../src/state/people/sagas.ts) updates groups at home. Adding a friend can prompt
or start a separate subscription according to settings. Following a remote timeline creates a subscription
in the home news feed. On a duplicate response, [`nodeFeedSubscribe`](../../src/state/feeds/sagas.ts) looks up
the matching subscription. If it disappeared in the meantime, the single operation clears its pending state
and a bulk operation can continue with the next contact. See the
[subscription tests](../../tests/state/feeds/sagas.test.ts).

## Deciding which controls to show

A principal describes who can perform an operation. [`isPermitted`](../../src/state/node/selectors.ts)
checks explicit blocks before evaluating the applicable principal against ownership, administrative rights,
subscriptions and group membership. `isPrincipalIn` only compares the configured audience. Neither check
can guarantee that a later node request will succeed.

For a picked posting, the original node can own the discussion. The
[discussion saga](../../src/state/detailedposting/sagas.ts) selects the receiver and original posting ID
and loads receiver features. Pass that context when checking operations there. The default permission check
selects receiver operations for a copy, but subscription and group checks use current-node features unless
the caller supplies the source features. [Blocked operations](../../src/state/blockedoperations/sagas.ts)
can also come from home for copies viewed on a third node.

A sheriff is a node responsible for moderation. The Google Play client can hide remote timelines based on
[sheriff coverage and marks](../../src/ui/page/CurrentPage.tsx). The
[report dialog](../../src/state/sherifforderdialog/sagas.ts) sends a complaint to the sheriff or, for the
sheriff account, submits a remote order through home. [Complaint review](../../src/state/complaints/sagas.ts)
loads groups and records decisions on the current node.
