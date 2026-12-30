# Navigation and UI

## From URL to page and back

The browser address contains both a node locator and a page within that node.
[Browser parsing](../../src/ui/browser.ts) accepts a passed `href` or a
[universal location](../../src/util/universal-url.ts). In `/@alice/~/post/42?comment=7`, `alice` expands to
`alice_0`, `~` leaves the node address for naming to resolve and the remaining path selects a posting and comment.

[Navigation sagas](../../src/state/navigation/sagas.ts) distinguish two decisions.

- A **near** transition changes the page within the current node. A **far** transition can resolve a new
  root and dispatch `OWNER_SWITCH`. A bare client launch defaults to news. A node's own root path opens
  its timeline. If a name resolves to no address, navigation falls back to news and reports the missing name.
- A **jump** [triggers](../../src/state/navigation/triggers.ts) `NEW_LOCATION`, pushing a history entry.
  The subsequent page change rebuilds the location with `replaceState`. Boot and
  [browser history traversal](../../src/ui/navigation/Navigation.tsx) use restore actions to revisit an entry.

[Route dispatch](../../src/location/root.ts) connects each page's two directions. `transform` maps source and
destination [locations](../../src/location/LocationInfo.ts) to a sequence of actions. If the sequence contains
a `homeOnly` page and the current node differs from home, navigation tries the home root first. Without a home
root it stops that transition. `build` derives a URL, title and indexing metadata from state. A build marked
with an error leaves history unchanged.

For example, [the posting route](../../src/location/post.ts) can open a posting, focus a comment and open a
lightbox. The [media route](../../src/location/media.ts) takes precedence when building the URL with the
lightbox open. Some parameters are inputs only. [Compose tests](../../tests/location/compose.test.ts) check
that prefilled text stays out of the rebuilt URL.

## Page and overlay ownership

[App](../../src/ui/App.tsx) keeps navigation, event delivery, errors and global dialogs mounted across pages.
[GlobalPage](../../src/ui/page/GlobalPage.tsx) hosts flows such as login and sign-up outside the node layout.
[CurrentPage](../../src/ui/page/CurrentPage.tsx) and node dialogs require a current node. With no node and no
global page, the welcome view waits for `NODE_READY`.

For a new page, add the [page type](../../src/state/navigation/pages.ts), its
[navigation action](../../src/state/navigation/actions.ts) and selector, register both route directions,
and mount the page in the appropriate switch. Global layout and home-only routing are independent choices.
Exercise both URL parsing and rebuilding in [route tests](../../tests/location/). Preserve lazy imports for
optional views and heavy controls such as the [video player](../../src/ui/control/VideoPlayer.tsx).

Use [`useOverlay`](../../src/ui/overlays/overlays.ts) for nested interactive layers. The manager tracks
parentage and stacking, controls body scrolling and routes Escape and mobile Back to the top layer.
The [Android bridge](../../src/api/android/types.ts) also reports network changes and asynchronous call results
through Navigation. Guard native features by availability and API version.

## Language and direction

[i18next](../../src/i18n/index.ts) loads bundled ICU messages, starts from browser preferences and falls back
to English. [Settings](runtime.md#settings-ownership) can override that choice. On a language change,
[document language handling](../../src/ui/document-language.ts) applies `lang`, `dir` and the matching Bootstrap
stylesheet. Only the latest language request can switch styles after an asynchronous load. If its stylesheet
fails, the opposite stylesheet is enabled while the document keeps the requested direction.

[Elapsed time](../../src/i18n/time.ts) uses project abbreviations and nonbreaking spaces in compact labels.
The translation controls the position of the relative marker in these labels. Full relative phrases use
`Intl.RelativeTimeFormat` for the UI language.

Use logical CSS properties and Bootstrap start/end utilities for layout. Register reading-direction symbols
in [`directionalIcons`](../../src/ui/material-symbols/index.tsx). In the
[lightbox](../../src/ui/lightbox/LightboxWindow.tsx) physical left and right map to different neighbors in RTL.
Keep buttons, arrow keys and swipes aligned while preserving the previous and next actions. Check both directions
with the [language tests](../../tests/ui/document-language.test.tsx) and
[swipe tests](../../tests/ui/lightbox/LightboxSwipe.test.tsx).
