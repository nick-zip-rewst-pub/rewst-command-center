#!/usr/bin/env node
/**
 * Build script for Rewst App Builder templates
 *
 * Combines the template HTML with src/ libraries and pages/ scripts
 * into a single self-contained HTML file in dist/
 *
 * Usage:
 *   node build.js                    # Build all templates
 *   node build.js appbuilder         # Build only app builder
 *   node build.js dashboard          # Build only dashboard
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

// Shared library files
const LIBS = {
  rewst_css: path.join(SRC, 'rewst-override-tailwind.css'),
  graphql_lib: path.join(SRC, 'zip-graphql-js-lib-v3.js'),
  dom_builder: path.join(SRC, 'rewst-dom-builder.js'),
};


// Build configurations
const BUILDS = {
  appbuilder: {
    template: path.join(ROOT, 'appbuilder-builder-template.html'),
    output: path.join(DIST, 'appbuilder-builder.html'),
    pages: {
      appbuilder_main_page: path.join(ROOT, 'pages-appbuilder', 'main.js'),
      appbuilder_builder_page: path.join(ROOT, 'pages-appbuilder', 'builder.js'),
      appbuilder_workflows_page: path.join(ROOT, 'pages-appbuilder', 'workflows.js'),
    }
  },
  // Add more builds here as needed:
  // dashboard: {
  //   template: path.join(ROOT, 'dashboard-spa-main-template.html'),
  //   output: path.join(DIST, 'dashboard-spa.html'),
  //   pages: { ... }
  // }
};

function readFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`  ERROR: File not found: ${filePath}`);
    return `/* FILE NOT FOUND: ${path.basename(filePath)} */`;
  }
  return fs.readFileSync(filePath, 'utf-8');
}

function build(name, config) {
  console.log(`\nBuilding: ${name}`);
  console.log(`  Template: ${path.relative(ROOT, config.template)}`);

  let html = readFile(config.template);

  // Replace shared library placeholders
  for (const [placeholder, libPath] of Object.entries(LIBS)) {
    const pattern = new RegExp(`\\{\\{\\s*${placeholder}\\s*\\}\\}`, 'g');
    if (pattern.test(html)) {
      const content = readFile(libPath);
      // Use function replacement to prevent $ from being treated as special replacement tokens
      html = html.replace(pattern, () => content);
      const sizeKB = (content.length / 1024).toFixed(1);
      console.log(`  Injected: {{ ${placeholder} }} <- ${path.basename(libPath)} (${sizeKB}KB)`);
    }
  }

  // Replace page placeholders
  for (const [placeholder, pagePath] of Object.entries(config.pages || {})) {
    const pattern = new RegExp(`\\{\\{\\s*${placeholder}\\s*\\}\\}`, 'g');
    if (pattern.test(html)) {
      const content = readFile(pagePath);
      // Use function replacement to prevent $ from being treated as special replacement tokens
      html = html.replace(pattern, () => content);
      const sizeKB = (content.length / 1024).toFixed(1);
      console.log(`  Injected: {{ ${placeholder} }} <- ${path.basename(pagePath)} (${sizeKB}KB)`);
    }
  }

  // Check for any remaining unresolved placeholders
  const remaining = html.match(/\{\{\s*\w+\s*\}\}/g);
  if (remaining) {
    console.warn(`  WARNING: Unresolved placeholders: ${[...new Set(remaining)].join(', ')}`);
  }

  // Write output
  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(config.output, html, 'utf-8');
  const totalKB = (html.length / 1024).toFixed(1);
  console.log(`  Output: ${path.relative(ROOT, config.output)} (${totalKB}KB)`);
}

// Main
const target = process.argv[2];

if (target && BUILDS[target]) {
  build(target, BUILDS[target]);
} else if (target) {
  console.error(`Unknown build target: ${target}`);
  console.log(`Available: ${Object.keys(BUILDS).join(', ')}`);
  process.exit(1);
} else {
  console.log('Building all templates...');
  for (const [name, config] of Object.entries(BUILDS)) {
    build(name, config);
  }
}

console.log('\nDone!');
