import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildLabel, compareVersions, decidePaperUpdate, manifestUrl, readManifest } from "../src/lib/paperLiveUpdate";

const root = [process.cwd(), path.resolve(process.cwd(), "..")].find((dir) => fs.existsSync(path.join(dir, "scripts/paper-live-update.json")))!;
const SUM = "a".repeat(64);
const good = { build: 1767000000, url: "https://github.com/mrmemo87-cell/g-brain-heist/releases/download/paper-live/paper-web-1767000000.zip", checksum: SUM, minNativeVersion: "1.0.3" };

test("the manifest is trusted only from our own release, with a real checksum and version", () => {
  assert.deepEqual(readManifest(good), good);
  assert.deepEqual(readManifest({ ...good, build: "1767000000", extra: 1 }), good);
  assert.equal(readManifest({ ...good, url: "https://evil.example/paper.zip" }), null);
  assert.equal(readManifest({ ...good, url: "https://github.com/someone/else/releases/download/x/a.zip" }), null);
  assert.equal(readManifest({ ...good, url: good.url.replace(".zip", ".apk") }), null);
  assert.equal(readManifest({ ...good, checksum: "abc" }), null);
  assert.equal(readManifest({ ...good, build: 0 }), null);
  assert.equal(readManifest({ ...good, build: 1.5 }), null);
  assert.equal(readManifest({ ...good, minNativeVersion: "new" }), null);
  assert.equal(readManifest("oops"), null);
  assert.equal(readManifest(null), null);
});

test("versions compare part by part", () => {
  assert.ok(compareVersions("1.0.10", "1.0.9") > 0);
  assert.ok(compareVersions("1.0.2", "1.0.3") < 0);
  assert.equal(compareVersions("1.0", "1.0.0"), 0);
  assert.ok(compareVersions("2", "1.9.9") > 0);
});

test("start-up decision: download newer code, ask for Play when the app is too old, otherwise nothing", () => {
  const m = readManifest(good)!;
  assert.deepEqual(decidePaperUpdate({ runningBuild: m.build - 60, nativeVersion: "1.0.3", manifest: m }), { action: "download", manifest: m });
  assert.deepEqual(decidePaperUpdate({ runningBuild: m.build, nativeVersion: "1.0.3", manifest: m }), { action: "none" }, "already running it");
  assert.deepEqual(decidePaperUpdate({ runningBuild: m.build + 60, nativeVersion: "1.0.3", manifest: m }), { action: "none" }, "never go back to older code");
  assert.deepEqual(decidePaperUpdate({ runningBuild: 1, nativeVersion: "1.0.2", manifest: m }), { action: "store" });
  assert.deepEqual(decidePaperUpdate({ runningBuild: 1, nativeVersion: "1.1.0", manifest: m }), { action: "download", manifest: m });
  assert.deepEqual(decidePaperUpdate({ runningBuild: 1, nativeVersion: "1.0.3", manifest: m, failedBuilds: [m.build] }), { action: "none" }, "code that failed here is not tried again");
  assert.deepEqual(decidePaperUpdate({ runningBuild: 1, nativeVersion: "1.0.3", manifest: null }), { action: "none" });
});

test("the app reads the manifest from the paper-live release unless a test channel is given", () => {
  assert.equal(manifestUrl(), "https://github.com/mrmemo87-cell/g-brain-heist/releases/download/paper-live/paper-update.json");
  assert.equal(manifestUrl("paper-live-test"), "https://github.com/mrmemo87-cell/g-brain-heist/releases/download/paper-live-test/paper-update.json");
});

test("the footer label shows when the running code was made", () => {
  assert.equal(buildLabel(1766916300, "en-GB", "Asia/Bishkek"), "28 Dec 2025, 16:05");
  assert.equal(buildLabel(0), "");
});

test("the minimum app version is a plain version, and the plugin sends nothing to Capgo", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "scripts/paper-live-update.json"), "utf8"));
  assert.match(cfg.minNativeVersion, /^\d+\.\d+\.\d+$/);
  const cap = fs.readFileSync(path.join(root, "capacitor.config.ts"), "utf8");
  assert.match(cap, /CapacitorUpdater:\s*\{[^}]*autoUpdate:\s*false/);
  assert.match(cap, /CapacitorUpdater:\s*\{[^}]*statsUrl:\s*''/);
});
