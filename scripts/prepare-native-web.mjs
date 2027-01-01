#!/usr/bin/env node
// Copy the web build (dist/) into dist-native/, the folder Capacitor ships inside the iPhone/Android apps,
// leaving out files the apps never load. The website build in dist/ is not changed.
//
// Usage: node scripts/prepare-native-web.mjs   (run after `npm run build`; `npm run native:sync` does both)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'dist');
const target = path.join(root, 'dist-native');

// Paths are relative to dist/, with forward slashes.
export const EXCLUDED_PREFIXES = [
  // Original Word/PDF sources and answer keys for admission tests; the test page uses admission-tests/pools.
  'admission-tests/source/',
];
const EXCLUDED_FILE = [
  /\.map$/i, // source maps
  /^components\/Biology\/.*\.(ts|md)$/i, // question-bank source copies (the app reads the .json and images)
  /^components\/Biology\/.*_REPORT\.json$/i, // extraction QA reports
  /^cambridge-tests\/.*\.pdf$/i, // full past-paper PDFs; the tests use their own HTML pages and images
];

// The Brains Heist Paper app ships only the app code and the few pages it links to: none of the game
// art, sounds, question banks or marketing pages. Paths are relative to dist/.
export const PAPER_APP_FILES = new Set([
  'index.html', 'logo.png', 'favicon.png', 'manifest.webmanifest', 'static-localization.js',
  'privacy.html', 'delete-account.html', 'terms.html',
]);
export const PAPER_APP_FOLDERS = ['assets/', 'icons/'];

export function shipsInPaperApp(relativePath) {
  const rel = relativePath.split(path.sep).join('/');
  if (/\.map$/i.test(rel)) return false;
  if (PAPER_APP_FILES.has(rel)) return true;
  return PAPER_APP_FOLDERS.some((folder) => rel.startsWith(folder) || rel === folder.slice(0, -1) || `${rel}/` === folder);
}

// The Brains Heist IELTS app ships the app code, the IELTS lesson and mock-test files, Blaze's sounds (Blaze
// himself is drawn by the app code),
// and the four pages it links to: none of the game art, game sounds, school question banks, other courses or
// marketing pages. Paths are relative to dist/.
export const IELTS_APP_FILES = new Set([
  'index.html', 'logo.png', 'favicon.png', 'manifest.webmanifest', 'static-localization.js', 'BRAINS-loader.webp',
  'privacy.html', 'delete-account.html', 'terms.html', 'refund.html',
  // The language button's picture: it is part of the shared page frame, so it is asked for on every page.
  'retention/heist-companion-v1.webp',
]);
export const IELTS_APP_FOLDERS = ['assets/', 'icons/', 'ielts/', 'sounds/mascot/'];

export function shipsInIeltsApp(relativePath) {
  const rel = relativePath.split(path.sep).join('/');
  if (/\.map$/i.test(rel)) return false;
  if (IELTS_APP_FILES.has(rel)) return true;
  const asFolder = rel.endsWith('/') ? rel : `${rel}/`;
  // A folder is entered when it is one of the shipped folders, lies inside one, or leads to a shipped file or folder.
  if (IELTS_APP_FOLDERS.some((folder) => rel.startsWith(folder) || asFolder === folder)) return true;
  if (!rel.endsWith('/')) return false;
  return IELTS_APP_FOLDERS.some((folder) => folder.startsWith(rel)) || [...IELTS_APP_FILES].some((file) => file.startsWith(rel));
}

/** `--flavor paper` or `--flavor ielts` on the command line, or BH_APP_FLAVOR, builds that app's folder. */
export function flavorFrom(argv = process.argv, env = process.env) {
  const flag = argv.indexOf('--flavor');
  const value = String((flag >= 0 ? argv[flag + 1] : env.BH_APP_FLAVOR) || '').trim().toLowerCase();
  return value === 'paper' || value === 'ielts' ? value : 'main';
}

export function shipsInApp(relativePath) {
  const rel = relativePath.split(path.sep).join('/');
  if (EXCLUDED_PREFIXES.some((prefix) => rel.startsWith(prefix))) return false;
  return !EXCLUDED_FILE.some((pattern) => pattern.test(rel));
}

// Inside the app the page sits between the phone's status bar and gesture bar instead of under them:
// without `viewport-fit=cover`, Capacitor's SystemBars pads the web view by the real system-bar insets
// (Android), and iOS keeps content inside the safe area. Pinch-zoom is off so pages cannot pan sideways.
export const NATIVE_VIEWPORT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';

export function nativeHtml(html) {
  return html.replace(/<meta\s+name=["']viewport["'][^>]*>/i, `<meta name="viewport" content="${NATIVE_VIEWPORT}" />`);
}

function rewriteTopLevelHtml(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const file = path.join(dir, entry.name);
    fs.writeFileSync(file, nativeHtml(fs.readFileSync(file, 'utf8')));
  }
}

function sizeOf(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? sizeOf(full) : fs.statSync(full).size;
  }
  return total;
}

function main() {
  if (!fs.existsSync(path.join(source, 'index.html'))) {
    console.error('dist/index.html not found. Run `npm run build` first.');
    process.exit(1);
  }
  const flavor = flavorFrom();
  const ships = flavor === 'paper' ? shipsInPaperApp : flavor === 'ielts' ? shipsInIeltsApp : shipsInApp;
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(source, src);
      if (!rel) return true;
      // Folders: skip excluded ones entirely; otherwise descend and judge each file.
      if (fs.statSync(src).isDirectory()) return ships(`${rel}/`);
      return ships(rel);
    },
  });
  rewriteTopLevelHtml(target);
  const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
  console.log(`dist-native ready${flavor === 'paper' ? ' for the Paper app' : flavor === 'ielts' ? ' for the IELTS app' : ''}: ${mb(sizeOf(target))} (web build dist/: ${mb(sizeOf(source))})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
