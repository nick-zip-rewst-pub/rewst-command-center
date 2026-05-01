# Claude Instructions — Rewst Command Center

## What this repo is

This is a **build/publishing pipeline**, not an app with its own runtime. It takes source files from a separate private development project and compiles them into self-contained HTML files for deployment via Rewst App Builder.

## The two-script workflow

### `publish.js` — GITIGNORED, internal only
- Copies source files from Nick's local development project into this repo
- Then calls `build.js` to compile everything
- Contains hardcoded local paths — **never commit this file**
- Run it: `node publish.js`

### `build.js` — committed, public
- Reads template HTML + source libraries + page scripts
- Injects file contents into `{{ placeholder }}` slots
- Outputs self-contained HTML to `dist/`
- Run it: `node build.js` or `node build.js appbuilder`

## What contributors see

The public repo only has:
- `build.js` — the build system
- `src/` — shared libraries (CSS, JS)
- `pages-appbuilder/` — page scripts
- `appbuilder-builder-template.html` — the template
- `dist/` — compiled output (also gitignored)

They do **not** see `publish.js` or how source files arrive here.

## Key rules

- `publish.js` stays gitignored. Do not add it to `.gitignore` exceptions or commit it.
- `dist/` stays gitignored. Compiled files are not tracked.
- Source files in `src/` and `pages-appbuilder/` are the canonical inputs — edit here if making direct changes.
- When adding a new build target, add it to the `BUILDS` object in `build.js`.

## Git identity

This repo is published under the `nick-zip-rewst-pub` GitHub account. Local git config should reflect:
- `user.name = nick-zip-rewst-pub`
- `user.email = nick.zip.rewst.pub@gmail.com`
