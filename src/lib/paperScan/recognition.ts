import jsQR from "jsqr";
import { LAYOUT, parseSheetToken } from "./layout";
import { homography, markerCandidates, transform, warp, type Raster, type Point } from "./omr";

function resize(image: Raster, width: number): Raster {
  const scale = width / image.width;
  const height = Math.round(image.height * scale);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor(x / scale));
      const sy = Math.min(image.height - 1, Math.floor(y / scale));
      const target = (y * width + x) * 4, source = (sy * image.width + sx) * 4;
      for (let c = 0; c < 4; c++) data[target + c] = image.data[source + c];
    }
  return { width, height, data };
}
function contrast(image: Raster): Raster {
  const histogram = new Uint32Array(256);
  for (let i = 0; i < image.data.length; i += 4)
    histogram[Math.round(image.data[i] * 0.299 + image.data[i + 1] * 0.587 + image.data[i + 2] * 0.114)]++;
  const total = image.width * image.height;
  let low = 0, high = 255, count = 0;
  for (let v = 0; v < 256; v++) { count += histogram[v]; if (count >= total * 0.01) { low = v; break; } }
  count = 0;
  for (let v = 255; v >= 0; v--) { count += histogram[v]; if (count >= total * 0.05) { high = v; break; } }
  const data = new Uint8ClampedArray(image.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const value = image.data[i] * 0.299 + image.data[i + 1] * 0.587 + image.data[i + 2] * 0.114;
    const gray = Math.max(0, Math.min(255, (value - low) * 255 / Math.max(40, high - low)));
    data[i] = data[i + 1] = data[i + 2] = gray;
    data[i + 3] = 255;
  }
  return { ...image, data };
}

/** Retry QR decoding at a quieter resolution and with contrast normalization.
 * Coordinates are always converted back to the untouched original photograph.
 */
/** A region of the photo, copied out at full resolution. */
function crop(image: Raster, x: number, y: number, width: number, height: number): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((y + row) * image.width + x) * 4;
    data.set(image.data.subarray(from, from + width * 4), row * width * 4);
  }
  return { width, height, data };
}

/** How long the QR search may run before the photo is refused (milliseconds).
 * A readable photo is decoded in about a second. Without a limit an unreadable
 * one kept searching for 15 to 40 seconds before saying so.
 */
export const QR_SEARCH_BUDGET_MS = 4000;

export function decodeSheetQr(image: Raster, budgetMs: number = QR_SEARCH_BUDGET_MS) {
  const started = Date.now();
  const reducedWidth = Math.round(image.width * Math.min(1, 1400 / Math.max(image.width, image.height)));
  // Each candidate is a raster plus where it sits in the photo: its scale and
  // the offset of its top-left corner.
  type Candidate = { raster: Raster; scale: number; x: number; y: number };
  const whole = (raster: Raster): Candidate => ({ raster, scale: image.width / raster.width, x: 0, y: 0 });
  // jsQR searches the whole frame for three finder patterns and can settle on
  // the wrong ones when the page has other strong texture: on a real photo
  // (21 Dec 2026) it missed a sharp code that a crop of the same photo read at
  // once. So after the whole-frame attempts the photo is searched in
  // overlapping windows. A window is 30% of the longer side and steps by
  // half of itself, so a code up to 15% of that side lies wholly inside one.
  const regions = (): [number, number, number, number][] => {
    const w = image.width, h = image.height;
    const size = Math.min(w, h, Math.round(Math.max(w, h) * 0.3)), step = Math.round(size / 2);
    const starts = (length: number) => {
      const out: number[] = [];
      for (let at = 0; at + size < length; at += step) out.push(at);
      out.push(length - size);
      return out;
    };
    const out: [number, number, number, number][] = [];
    for (const y of starts(h)) for (const x of starts(w)) out.push([x, y, size, size]);
    return out;
  };
  // Whole-frame attempts also try an inverted code, as before. Windows are a
  // rescue for a printed (dark on light) code, so they skip the inverted pass
  // and twice as many fit in the time allowed.
  type Attempt = { make: () => Candidate; invert: boolean };
  const candidates: Attempt[] = [
    { make: () => whole(image), invert: true },
    { make: () => whole(resize(image, reducedWidth)), invert: true },
    { make: () => whole(contrast(image)), invert: true },
    ...regions().map(([x, y, w, h]) => ({ make: (): Candidate => ({ raster: crop(image, x, y, w, h), scale: 1, x, y }), invert: false })),
  ];
  // A window can land on print that only looks like a code and decode nonsense.
  // That is not proof the sheet is foreign: keep looking, and report it only
  // if nothing better turns up.
  let foreign: unknown;
  for (const [index, candidate] of candidates.entries()) {
    // The first whole-frame attempt always runs, however slow the device.
    if (index > 0 && Date.now() - started > budgetMs) break;
    const { raster, scale, x, y } = candidate.make();
    const qr = jsQR(raster.data, raster.width, raster.height, { inversionAttempts: candidate.invert ? "attemptBoth" : "dontInvert" });
    if (!qr) continue;
    let sheetId: string;
    try { sheetId = parseSheetToken(qr.data); } catch (error) {
      // A code read from the whole photo is trusted: it is some other QR.
      if (candidate.invert) throw error;
      foreign ??= error; continue;
    }
    const point = (p: Point) => ({ x: x + p.x * scale, y: y + p.y * scale });
    return { sheetId, version: qr.version, corners: [
      point(qr.location.topLeftCorner), point(qr.location.topRightCorner),
      point(qr.location.bottomRightCorner), point(qr.location.bottomLeftCorner),
    ] };
  }
  if (foreign) throw foreign;
  throw new Error("The QR code could not be read. Hold the phone flat above the sheet, keep the whole page in the photo and avoid glare.");
}

/** Canonical-pixel distance the decoded QR may land from its printed spot.
 * The QR sits in the top-right, so it barely moves when the bottom-left
 * corner is wrong: on a real photo the footer dot taken as that corner moved
 * it 21 px against 12 px for the true square. The strict pass therefore runs
 * first, exactly as before; the looser one only rescues a curled page when
 * nothing passes strictly.
 */
const QR_TOLERANCES = [10, 16];

export function normalizeScanPhoto(image: Raster) {
  const qr = decodeSheetQr(image);
  const modules = 17 + qr.version * 4;
  const unit = LAYOUT.qr.size / (modules + 8);
  const left = LAYOUT.qr.x + 4 * unit, top = LAYOUT.qr.y + 4 * unit, size = modules * unit;
  const canonical = [{ x: left, y: top }, { x: left + size, y: top },
    { x: left + size, y: top + size }, { x: left, y: top + size }];
  const [tl, tr, br, bl] = qr.corners;
  const scale = (Math.hypot(tr.x - tl.x, tr.y - tl.y) + Math.hypot(bl.x - tl.x, bl.y - tl.y)) / (2 * size);
  const affine = [tl, tr, { x: tr.x + bl.x - tl.x, y: tr.y + bl.y - tl.y }, bl];
  let lastError: unknown;
  const convex = (points: Point[]) => {
    for (let i = 0; i < 4; i++) {
      const a = points[i], b = points[(i + 1) % 4], c = points[(i + 2) % 4];
      if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) <= 0) return false;
    }
    return true;
  };
  // How far the decoded QR lands from its printed position once these four
  // squares are taken as the page corners (in canonical sheet pixels).
  const qrError = (centres: Point[]) => {
    try {
      const sourceToCanonical = homography(centres, LAYOUT.markers);
      return Math.max(...qr.corners.map((p, i) => {
        const mapped = transform(sourceToCanonical, p);
        return Math.hypot(mapped.x - canonical[i].x, mapped.y - canonical[i].y);
      }));
    } catch { return Infinity; }
  };
  // Find the squares in the ORIGINAL image, not in a clipped coarse warp.
  // Strict darkness first; a looser test rescues squares washed out by light.
  for (const tolerance of QR_TOLERANCES) {
  for (const thresholdFactor of [0.72, 0.85]) {
    for (const corners of [qr.corners, affine]) {
      for (const radius of [140, 260, 400]) {
        try {
          const estimate = homography(canonical, corners);
          const expected = LAYOUT.markers.map((p) => transform(estimate, p));
          const lists = markerCandidates(image, radius * scale, expected, scale, thresholdFactor, 5);
          // Four plausible dark blobs alone are insufficient: choose the set of
          // squares under which the decoded QR lands at its printed location.
          // Nearest squares first, as a flat page expects; a farther one is
          // used only when the nearer set puts the QR out of place.
          let best: { centres: Point[]; distance: number } | null = null;
          for (const a of lists[0]) for (const b of lists[1]) for (const c of lists[2]) for (const d of lists[3]) {
            const centres = [a, b, c, d];
            if (new Set(centres.map((p) => `${p.x}:${p.y}`)).size !== 4 || !convex(centres)) continue;
            if (qrError(centres) > tolerance) continue;
            const distance = centres.reduce((sum, p, i) => sum + Math.hypot(p.x - expected[i].x, p.y - expected[i].y), 0);
            if (!best || distance < best.distance) best = { centres, distance };
          }
          if (!best) throw new Error("Page corners disagree with the QR position.");
          const normalized = warp(image, homography(LAYOUT.markers, best.centres));
          const verified = markerCandidates(normalized, 28, LAYOUT.markers, 1, thresholdFactor).map((list) => list[0]);
          if (verified.some((p, i) => Math.hypot(p.x - LAYOUT.markers[i].x, p.y - LAYOUT.markers[i].y) > 4))
            throw new Error("Page calibration could not be verified.");
          return { sheetId: qr.sheetId, image: normalized };
        } catch (error) { lastError = error; }
      }
    }
  }
  }
  throw new Error("The page corners could not be matched. Include all four squares and leave a little space around the sheet.", { cause: lastError });
}
