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

// The IELTS app uses the same rules with its own names (src/lib/ieltsLiveUpdate.ts).
test("the IELTS app reads its own manifest on its own channel and never Paper's", async () => {
  const ielts = await import("../src/lib/ieltsLiveUpdate");
  assert.equal(ielts.ieltsManifestUrl(), "https://github.com/mrmemo87-cell/g-brain-heist/releases/download/ielts-live/ielts-update.json");
  assert.equal(ielts.ieltsManifestUrl("ielts-live-test"), "https://github.com/mrmemo87-cell/g-brain-heist/releases/download/ielts-live-test/ielts-update.json");
  assert.notEqual(ielts.ieltsManifestUrl(), manifestUrl());
  assert.equal(ielts.IELTS_PLAY_URL, "https://play.google.com/store/apps/details?id=com.brainsheist.ielts");
  assert.equal(ielts.IELTS_RUNNING_BUILD, 0);
  assert.equal(ielts.IELTS_UPDATE_CHANNEL, "ielts-live");
  const update = { ...good, url: good.url.replace("paper-live/paper-web", "ielts-live/ielts-web") };
  assert.deepEqual(ielts.decideIeltsUpdate({ runningBuild: good.build - 60, nativeVersion: "1.0.0", manifest: ielts.readManifest({ ...update, minNativeVersion: "1.0.0" }) }).action, "download");
  assert.deepEqual(ielts.decideIeltsUpdate({ runningBuild: good.build - 60, nativeVersion: "1.0.0", manifest: ielts.readManifest({ ...update, minNativeVersion: "1.1.0" }) }).action, "store");
  assert.deepEqual(ielts.decideIeltsUpdate({ runningBuild: good.build, nativeVersion: "1.0.0", manifest: ielts.readManifest(update) }).action, "none");
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "scripts/ielts-live-update.json"), "utf8")).minNativeVersion, "1.0.0");
});

test("the IELTS app does not update in the middle of a test or a task", async () => {
  const source = fs.readFileSync(path.join(root, "src/native/ieltsLiveUpdate.ts"), "utf8");
  const pattern = new RegExp(source.match(/return \/(\^.+)\/\.test\(pathname\);/)![1]!);
  for (const busy of ["/ielts/exam/abc", "/ielts/mocks/123", "/ielts/reading/30", "/ielts/listening/4", "/ielts/writing/9", "/ielts/speaking/2", "/ielts/trial-test", "/ielts/listening-screener", "/ielts/writing-screener", "/ielts/reading-screener", "/ielts/speaking-pilot/7", "/ielts/speaking-mock/3"]) assert.ok(pattern.test(busy), busy);
  for (const free of ["/ielts", "/ielts/course", "/ielts/course/3", "/ielts/account", "/ielts/journey", "/ielts/mocks", "/ielts/mocks/marking", "/ielts/practice/assigned", "/ielts/start", "/ielts/apply-prime", "/ielts/reading/result/5".replace("reading/result", "review-result/reading")]) assert.ok(!pattern.test(free), free);
  assert.match(source, /if \(inATest\(\)\) return;\n\n    const bar = showUpdatingBar\(\);/);
  assert.match(source, /say\('Updating Brains Heist IELTS…'\)/);
});
