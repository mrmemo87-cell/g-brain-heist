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
export function decodeSheetQr(image: Raster) {
  const reducedWidth = Math.round(image.width * Math.min(1, 1400 / Math.max(image.width, image.height)));
  const candidates = [() => image, () => resize(image, reducedWidth), () => contrast(image)];
  for (const candidate of candidates) {
    const raster = candidate();
    const qr = jsQR(raster.data, raster.width, raster.height, { inversionAttempts: "attemptBoth" });
    if (!qr) continue;
    const sheetId = parseSheetToken(qr.data);
    const sx = image.width / raster.width, sy = image.height / raster.height;
    const point = (p: Point) => ({ x: p.x * sx, y: p.y * sy });
    return { sheetId, version: qr.version, corners: [
      point(qr.location.topLeftCorner), point(qr.location.topRightCorner),
      point(qr.location.bottomRightCorner), point(qr.location.bottomLeftCorner),
    ] };
  }
  throw new Error("The QR code could not be read. Keep it visible and avoid glare.");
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
