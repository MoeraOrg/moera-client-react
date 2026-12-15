# Moera Web Client

## Resources

* Live network: https://web.moera.org
* Read more about Moera at https://moera.org
* Bugs and feature requests: https://github.com/MoeraOrg/moera-issues/issues
* How to set up a complete Moera Development Environment:
http://moera.org/development/development-environment.html

## Installation instructions

1. Install Node.js 24.24.0 or later. If you use nvm, run `nvm install` and
   `nvm use` in the source directory to select the version from `.nvmrc`.
2. Go to the source directory.
3. Install project dependencies with `npm ci`.
4. If you use your own [naming server][1], make sure its location is set correctly
   in client settings.
5. Run `npm start` to open the development server on port 3000. For HTTPS
   with certificates from `.ssl/`, run `./run` (`run.cmd` on Windows).

Use `PORT` to change the port and `BROWSER=none` to skip opening a browser.
The server reads these settings from the environment or `.env.local`.

## Development commands

* `npm run build` checks types, lints the source and builds the client in `build/`.
* `npm run typecheck` and `npm run lint` run the checks separately.
* `npm test` runs Jest once. Use `npm test -- --watch` to watch for changes.
* `npm run analyze` builds the client and opens Webpack Bundle Analyzer.
* `npm run update-twemoji` regenerates `src/util/twemoji-data.json` from the
  cdnjs manifest for the version recorded in that file. To select a specific
  version, run `npm run update-twemoji -- 15.0.3`. To use a downloaded manifest,
  append its path after the version.

### Translations

Both commands require the Tolgee CLI and access to the project's Tolgee workspace.

* `npm run push-translations` uploads the local translations for all five
  supported languages. **This overwrites existing translations in Tolgee
  and removes remote keys missing from the local files.**
* `npm run pull-translations` downloads translations from Tolgee into
  `src/i18n/locales/{languageTag}/message.json`. Save any local edits before
  pulling, as the download can overwrite them.

## Note for WebStorm/IntelliJ users

Select Node.js 24.24.0 or later as the project's Node.js runtime in the IDE settings.

The project uses absolute paths for imports. If your IDE reports unresolved
imports, check these settings.

1. Mark the `src/` directory as a Resources Root.
2. Go to **Settings > Editor > Code Style > JavaScript**, go to
   the **Imports** tab and tick **Use paths relative to the project, resource
   or sources roots**.
3. Go to **Settings > Editor > Code Style > TypeScript**, go to
   the **Imports** tab and tick **Use paths relative to tsconfig.json**.

[1]: https://github.com/MoeraOrg/moera-naming
