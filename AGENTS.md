# TypeScript

1. Always use double quotes for string literals. Except in the case when
   the string contains a double quote.
2. Always use double quotes for imports when importing a module from
   the project. Use single quotes when importing a third-party module.
3. Put third-party imports at the top of the file and local imports below. Put
   a blank line between them.
4. Do not use `enum` or `namespace`. Represent string-valued enumerations as
   string literal union types, adding new values with `|`. For example:
   `type NodeSourceUriService = "telegram" | "rss" | "livejournal"`.
5. When adding an import or dependency, consider how it and its transitive dependencies affect bundle size.
   Reuse existing lazy-loading entry points. Load large optional libraries with `import()` when the feature needs them.

# React

1. Pass `ref` as a regular component prop. Do not use `forwardRef`; modern
   React supports `ref` as a prop.

# Bidirectional UI

1. Support both left-to-right (LTR) and right-to-left (RTL) layouts in UI changes. Use logical CSS properties and
   Bootstrap start/end utilities for direction-dependent spacing, alignment, and positioning. Use `:dir(rtl)` for
   CSS adjustments that require an explicit direction check.
2. Add icons whose horizontal direction follows the reading direction to the `directionalIcons` list used by
   `<Icon>`, such as back and forward arrows and the comment send icon. `<Icon>` applies the `directional-icon`
   class automatically. Preserve the orientation of icons whose meaning is independent of reading direction.
3. Mirror the placement and arrows of back/forward and previous/next controls in RTL while preserving the action
   and accessible label of each control. Keep horizontal keyboard shortcuts and swipe gestures consistent with
   the visible navigation direction.
4. Verify affected layouts and navigation controls in both LTR and RTL.

# Actions

1. Literal names of actions should correspond to their function names and type
   names. For example, literal: "DO_SMTH", function: `doSmth()`,
   type: DoSmthAction.
2. Action functions are for creating action objects only. Do not add any
   additional logic to these functions.

# State

1. When adding or changing posting references in a state branch, update that branch's
   `src/state/<branch>/references.ts`. If needed, also update its collector's import and call in
   `getReferencedPostings` in `src/state/postings/cache.ts`.
2. In `src/state/<branch>/references.ts`, the only exported function must be the default export
   `getReferencedPostings`. Keep helper functions private or in other modules.

# Node names

1. The Node API accepts and returns only expanded node names in node identifier fields, such as `alice_0`.
2. Short node names, such as `alice`, may appear in URLs, search queries, and content such as post or comment
   bodies. Expand short names as early as possible when extracting them as node identifiers from these sources,
   so the rest of the code can rely on receiving expanded names.

## Documents

1. Keep all project documentation under `doc/`. Do not create documentation files in `docs/` or elsewhere.
2. Use directories like `doc/plans/` or `doc/specs/`. Do not use `doc/superpowers/`, because this is plugin-specific.
3. Format all documents with a maximum line length of 120 characters.

# Commit messages

1. Limit the subject line and each line of the commit message body to 72 characters.
2. End the subject line with a period if the message has no body. Omit the period if the message has a body.
