# Rewst Command Center

A build system for composing self-contained Rewst App Builder HTML files from modular source libraries and page scripts.

## How it works

Source files (`src/`, `pages-appbuilder/`, templates) are combined by `build.js` into single, deployable HTML files in `dist/`. Template placeholders like `{{ graphql_lib }}` are replaced with inlined file contents at build time.

## Usage

```bash
node build.js              # Build all templates
node build.js appbuilder   # Build only the app builder
```

Output goes to `dist/`.

## Structure

```
src/                        # Shared libraries (CSS, JS)
pages-appbuilder/           # Page-specific scripts for the app builder
appbuilder-builder-template.html  # Template with {{ placeholders }}
build.js                    # Build script
dist/                       # Compiled output (gitignored)
```

## Adding a new build target

Add an entry to the `BUILDS` object in `build.js` with a template path, output path, and page scripts. The build system handles injection automatically.
