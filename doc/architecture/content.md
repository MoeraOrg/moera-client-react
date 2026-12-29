# Composing and displaying entries

## Editing and serialization

Formik owns the live values in [posting](../../src/ui/compose/PostingCompose.tsx) and
[comment](../../src/ui/comment/compose/CommentCompose.tsx) forms. Redux owns the loaded entry, draft and request
state. The shared [rich text editor](../../src/ui/control/richtexteditor/RichTextEditor.tsx) converts between
plain text, Markdown, HTML and the visual editor's Slate document (`Scripture`).
[RichTextValue](../../src/ui/control/richtexteditor/rich-text-value.ts) serializes visual edits as HTML and orders
embedded media by their appearance in the text before the remaining attachments.

The [posting](../../src/ui/compose/posting-compose.ts) and [comment](../../src/ui/comment/compose/comment-compose.ts)
converters serialize the editable body and link previews as JSON in `bodySrc`. The source format and attachments
travel separately. A posting form can fix its audience, which overrides even a restored draft's visibility on both
autosave and submission. Only new posts specify feed publications and their schedule.

[Preview generation](../../src/state/linkpreviews/sagas.ts) asks the home node about external URLs and derives Moera
previews from [cached or fetched postings](postings.md). It keeps the URL from the text and removes temporary avatar
paths from the preview because the preview becomes part of the signed body.

## Draft lifetime and retries

Drafts live on the home node even when publishing elsewhere. The [compose sagas](../../src/state/compose/sagas.ts)
open a new posting draft by ID. For an edit they load the posting and its update draft together, looking up the
draft by receiver and posting ID. An update event for that posting raises a conflict warning in the active editor.

The [compose reducer](../../src/state/compose/reducer.ts) tracks two independent lifetimes.

- Replacing the page or embedded editor changes `formId`. Late responses cannot reset or navigate the new editor.
- The list of new posting drafts survives editor replacement. It merges changes received during the initial load.
  Switching the receiving node invalidates the list and its outstanding requests via `draftListVersion`.

[useDraftSaver](../../src/ui/draft/draft-saver.ts) throttles autosaves, skips overlapping saves and pauses on
submission. Retrying an unchanged create request from the same form reuses its idempotency key. The first change
to the submitted content rotates the key and resumes autosave. Keep the comparison in sync with submission when
adding fields, including changes outside the text such as the reply target. See the
[submission tests](../../tests/ui/compose/submission.test.ts).

## Upload and publication

1. The [upload helper](../../src/state/mediaupload/media-upload.ts) sends private media to the home node.
   Large browser files use parallel chunk uploads followed by finalization. For a different destination the
   [editor saga](../../src/state/richtexteditor/sagas.ts) obtains a lease for that node. Draft conversion maps
   attachments back to the home node's perspective, preserving the lease for later submission.
2. [RichTextEditorMedia](../../src/ui/control/richtexteditor/media/RichTextEditorMedia.tsx) blocks submission during
   upload, attaches a batch only if every file succeeds and ignores late completions after unmount.
3. Normally, `composePostSaga` writes to the current node. The
   [comment saga](../../src/state/detailedposting/sagas.ts) targets the discussion's receiver and posting ID, which
   can differ from the displayed copy. When video compression is pending, both delegate publication to the home
   node's remote API. The response acknowledges the request without returning a final entry.
4. On direct publication, caption updates are separate writes to attachment postings. A later failure can leave
   the main entry published. On success, [compose triggers](../../src/state/compose/triggers.ts) cache the returned
   posting, update its timeline story if present and navigate the standalone page or reset the embedded editor.

Draft deletion is separate from publication. A posting submission waits for its own outstanding autosave before
choosing the draft to delete, even if another editor has opened. When submitting a comment without a draft ID,
cleanup waits briefly for a matching save event. See the [compose saga tests](../../tests/state/compose/sagas.test.ts).

## Native upload recovery

The [Android uploader](../../src/ui/hook/android-uploader.ts) negotiates native upload support with the host.
An upload can outlive its editor. After the draft loads, [recovery](../../src/ui/hook/android-upload-recovery.ts)
requests upload states and restores missing attachments. It acknowledges a completed upload only when the
matching saved draft contains the media ID. This keeps the upload recoverable between completion and autosave.
The [Android tests](../../tests/ui/hook/android-uploader.test.ts) cover concurrent editors and first saves.

## Rendering node content

The [validation worker](../../src/safe/index.ts) checks the shape of decoded bodies. HTML still requires sanitization.
The [posting](../../src/state/postings/reducer.ts) and [comment](../../src/state/detailedposting/reducer.ts) reducers
prepare `body` and `bodyPreview` with the corresponding [HTML policies](../../src/util/html.ts). These filter markup,
scope fragment links to the entry and set text direction. Editor imports have a separate policy.

[EntryHtml](../../src/ui/entry/EntryHtml.tsx) expects prepared HTML. It turns mentions and hashtags into navigation
controls and resolves `hash:` images against the entry's attachments, omitting unmatched hashes.
[Remote media](../../src/state/remotemedia/) loads missing metadata using the attachment grant and caches it by
node and media ID. When adding markup, check both the HTML policies and the
[rendering tests](../../tests/ui/entry/EntryHtml.test.tsx).
