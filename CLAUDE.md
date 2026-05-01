# Claude Instructions — Rewst Command Center

## What this repo is

A build system for composing self-contained Rewst App Builder HTML files from modular source libraries and page scripts.

## How the build works

`build.js` reads template HTML + source libraries + page scripts and injects file contents into `{{ placeholder }}` slots, outputting a single deployable HTML file to `dist/`.

```bash
node build.js              # Build all targets
node build.js appbuilder   # Build only the app builder
```

## Key rules

- `dist/` is gitignored — compiled files are not tracked
- Source files in `src/` and `pages-appbuilder/` are the canonical inputs
- When adding a new build target, add it to the `BUILDS` object in `build.js`
