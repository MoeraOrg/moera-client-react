# Posting cache and linked postings

The [posting cache](../../src/state/postings/state.ts) shares content across [feeds](feeds.md), the detail page,
editors and dialogs. It survives navigation between nodes. A posting ID is unique only within its node. Use the
node that supplied the posting, even when another node is on screen. Resolve
[relative names](../../src/util/rel-node-name.ts) before indexing the cache and keep the node name or URL
separate from the posting ID.

## Originals and picked copies

A picked posting is a copy stored under its own ID on another node. Its `receiverName` and `receiverPostingId`
identify the original. The [reducer](../../src/state/postings/reducer.ts) records each distinct copy in the
original's `picked` list, even if the original has never been fetched. A cache entry can therefore hold only
metadata. Use [`isPostingCached`](../../src/state/postings/selectors.ts) to check for content.

[`LinkedPosting`](../../src/ui/entry/LinkedPosting.tsx) uses `getPickedPosting` to look for the original first,
then a copy on the home node, then a copy on the parent posting's node. It skips entries without content.
Attachments and the gallery use the selected posting's node. Compact views and links with no available content
use the preview embedded in the body if it identifies the owner. Preview generation and full postings use
the [original's first publication date](../../src/state/postings/selectors.ts), falling back to creation time
when unknown.

## Loading linked postings

The reducer sanitizes posting bodies, strips nested `linkedPostings` and clears outgoing links on refresh.
Saving content alone triggers no link requests. Loaders that need linked content pass the original response to
[`loadPostingReferencesInPostings`](../../src/state/postings/sagas.ts) or its single-posting or story wrapper
after dispatching the primary postings. This includes [preview generation](../../src/state/linkpreviews/sagas.ts)
when it fetches a posting. [Media caption updates](../../src/state/mediaupload/media-upload.ts) save the
caption posting directly without following links.

1. Process the whole batch for one node together. Walk nested postings once by ID, skipping already cached
   secondary postings and their incoming subtrees. Save new ones separately before following any body links.
   This handles cycles and lets backlinks and sibling links reuse the batch.
2. Request remote media for new secondary postings. For each saved posting, replace its outgoing references with
   the targets of [universal posting URLs](../../src/util/universal-url.ts) in `body.linkPreviews`, its directly
   linked postings and their originals. Removing a link leaves independently cached copies available.
3. Request missing body targets once per node and ID in the batch. Skip a link if its parent supplies a matching
   picked copy. The story wrapper also loads uncached remote postings for `posting-added` stories that have
   remote identifiers but no embedded posting.

See the [graph loading tests](../../tests/state/postings/linked.test.ts) and
[preview fallback tests](../../tests/ui/entry/LinkedPosting.test.tsx).

## Retention and eviction

[Triggers](../../src/state/postings/triggers.ts) request maintenance on receipt or refresh of a feed slice, feed reset,
owner switches, the ten-minute pulse and wake-up. The maintenance saga waits one microtask to coalesce synchronous
requests, collects references once from the current state and dispatches `POSTINGS_PRUNE`. Selector reads do
no maintenance.

Each branch that needs to retain postings owns a `src/state/<branch>/references.ts` collector. Export only the default
`getReferencedPostings`, resolve relative names from the supplied state and register the collector in
[`cache.ts`](../../src/state/postings/cache.ts). Roots include stored and pending feed stories, the detail page,
the composer, open dialogs and the [lightbox](../../src/state/lightbox/references.ts). The lightbox protects the
parent on both the current and media nodes. It [matches](../../src/state/lightbox/selectors.ts) either the local
or remote media ID to retain the caption on the media node.

The [posting collector](../../src/state/postings/references.ts) adds entries undergoing deletion or verification,
then follows links, attached media postings and picked copies from these roots. Deduplicating by node and ID
terminates cycles. Unreachable cycles receive no protection.

Reachable entries are outside the global budget of **300 unused entries**. A long retained feed can therefore
keep more than 300 postings alive. When over budget, `prunePostings` removes the oldest eligible entries first
and drops emptied node buckets. `lastUsedAt` records the last load or observed change in reachability in Unix
seconds. An entry becomes eligible after 60 seconds. A release detected at maintenance gets a full grace
period, so a burst can temporarily exceed the budget. Metadata changes preserve the posting object's identity.
See the [cache](../../tests/state/postings/cache.test.ts) and
[scheduling](../../tests/state/postings/maintenance.test.ts) tests.
