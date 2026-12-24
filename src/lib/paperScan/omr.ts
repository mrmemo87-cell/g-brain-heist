import {
  LAYOUT,
  bubblePosition,
  type ScanQuestion,
  type DetectedRow,
} from "./layout";
export interface Point {
  x: number;
  y: number;
}
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
/** Solve an eight-parameter homography. Fail closed on degenerate geometry. */
export function homography(
  from: readonly Point[],
  to: readonly Point[],
): number[] {
  if (from.length !== 4 || to.length !== 4)
    throw new Error("Four page corners are required.");
  const rows: number[][] = [];
  from.forEach((p, i) => {
    const q = to[i];
    rows.push(
      [p.x, p.y, 1, 0, 0, 0, -q.x * p.x, -q.x * p.y, q.x],
      [0, 0, 0, p.x, p.y, 1, -q.y * p.x, -q.y * p.y, q.y],
    );
  });
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let i = col + 1; i < 8; i++)
      if (Math.abs(rows[i][col]) > Math.abs(rows[pivot][col])) pivot = i;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    const d = rows[col][col];
    if (Math.abs(d) < 1e-9)
      throw new Error("The page is too tilted. Retake it from above.");
    for (let j = col; j <= 8; j++) rows[col][j] /= d;
    for (let i = 0; i < 8; i++) {
      if (i === col) continue;
      const f = rows[i][col];
      for (let j = col; j <= 8; j++) rows[i][j] -= f * rows[col][j];
    }
  }
  return [...rows.map((r) => r[8]), 1];
}
export function transform(h: number[], p: Point): Point {
  const d = h[6] * p.x + h[7] * p.y + h[8];
  return {
    x: (h[0] * p.x + h[1] * p.y + h[2]) / d,
    y: (h[3] * p.x + h[4] * p.y + h[5]) / d,
  };
}
const luminance = (data: Uint8ClampedArray, index: number) =>
  data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
export function warp(source: Raster, canonicalToSource: number[]): Raster {
  const data = new Uint8ClampedArray(LAYOUT.width * LAYOUT.height * 4);
  data.fill(255);
  for (let y = 0; y < LAYOUT.height; y++)
    for (let x = 0; x < LAYOUT.width; x++) {
      const p = transform(canonicalToSource, { x, y });
      const sx = Math.round(p.x),
        sy = Math.round(p.y);
      if (sx < 0 || sy < 0 || sx >= source.width || sy >= source.height)
        continue;
      const i = (y * LAYOUT.width + x) * 4,
        j = (sy * source.width + sx) * 4;
      data[i] = source.data[j];
      data[i + 1] = source.data[j + 1];
      data[i + 2] = source.data[j + 2];
    }
  return { width: LAYOUT.width, height: LAYOUT.height, data };
}
export function markerCentres(
  image: Raster,
  searchRadius = 100,
  expected: readonly Point[] = LAYOUT.markers,
  markerScale = 1,
): Point[] {
  return markerCandidates(image, searchRadius, expected, markerScale).map((list) => list[0]);
}
/** Every corner-square-shaped blob near each expected corner, nearest first.
 * Callers that know more about the page (the QR position) choose among them,
 * so a footer dot that happens to sit closer than a curled page's real corner
 * cannot win by distance alone. `thresholdFactor` loosens the darkness test
 * for squares washed out by strong light.
 */
export function markerCandidates(
  image: Raster,
  searchRadius = 100,
  expected: readonly Point[] = LAYOUT.markers,
  markerScale = 1,
  thresholdFactor = 0.72,
  limit = 1,
): Point[][] {
  return expected.map((p) => {
    const minX = Math.max(0, Math.round(p.x - searchRadius)),
      maxX = Math.min(image.width - 1, Math.round(p.x + searchRadius));
    const minY = Math.max(0, Math.round(p.y - searchRadius)),
      maxY = Math.min(image.height - 1, Math.round(p.y + searchRadius));
    if (minX >= maxX || minY >= maxY)
      throw new Error("Keep all four corner squares visible. Retake the photo.");
    // Relative contrast works for grey photocopies and uneven phone lighting.
    const background: number[] = [];
    for (let y = minY; y <= maxY; y += 4)
      for (let x = minX; x <= maxX; x += 4)
        background.push(luminance(image.data, (y * image.width + x) * 4));
    background.sort((a, b) => a - b);
    const threshold = Math.min(thresholdFactor >= 0.8 ? 215 : 190, background[Math.floor(background.length * 0.8)] * thresholdFactor);
    const width = maxX - minX + 1,
      height = maxY - minY + 1,
      visited = new Uint8Array(width * height);
    const candidates: { point: Point; distance: number }[] = [];
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const local = (y - minY) * width + x - minX;
        if (visited[local]) continue;
        visited[local] = 1;
        if (luminance(image.data, (y * image.width + x) * 4) >= threshold) continue;
        const queue = [{ x, y }];
        let count = 0,
          xsum = 0,
          ysum = 0,
          left = x,
          right = x,
          top = y,
          bottom = y;
        for (let head = 0; head < queue.length; head++) {
          const current = queue[head];
          count++;
          xsum += current.x;
          ysum += current.y;
          left = Math.min(left, current.x);
          right = Math.max(right, current.x);
          top = Math.min(top, current.y);
          bottom = Math.max(bottom, current.y);
          for (const [dx, dy] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nx = current.x + dx,
              ny = current.y + dy;
            if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
            const index = (ny - minY) * width + nx - minX;
            if (visited[index]) continue;
            visited[index] = 1;
            if (luminance(image.data, (ny * image.width + nx) * 4) < threshold)
              queue.push({ x: nx, y: ny });
          }
        }
        const w = right - left + 1,
          h = bottom - top + 1;
        if (
          count < 100 * markerScale * markerScale ||
          count > 1800 * markerScale * markerScale ||
          w < 10 * markerScale ||
          h < 10 * markerScale ||
          w > 65 * markerScale ||
          h > 65 * markerScale ||
          w / h < 0.5 ||
          w / h > 2 ||
          count / (w * h) < 0.48
        )
          continue;
        const point = { x: xsum / count, y: ysum / count };
        let solid = 0, samples = 0;
        const core = Math.max(2, Math.floor(Math.min(w, h) * 0.16));
        for (let dy = -core; dy <= core; dy++)
          for (let dx = -core; dx <= core; dx++) {
            samples++;
            const px = Math.round(point.x) + dx, py = Math.round(point.y) + dy;
            if (luminance(image.data, (py * image.width + px) * 4) < threshold) solid++;
          }
        if (solid / samples < 0.9) continue;
        // A filled answer bubble near the footer is not a corner square.
        // Measure to the outer edge of the shape. A short light run inside it
        // (glare, a paper speck) must not cut the ray short.
        const radii: number[] = [];
        const speck = Math.max(2, Math.round(Math.min(w, h) * 0.3));
        for (let angle = 0; angle < 32; angle++) {
          const a = angle * Math.PI * 2 / 32;
          let radius = 0, gap = 0;
          for (let r = 1; r <= Math.max(w, h); r++) {
            const px = Math.round(point.x + Math.cos(a) * r);
            const py = Math.round(point.y + Math.sin(a) * r);
            if (px < minX || px > maxX || py < minY || py > maxY) break;
            if (luminance(image.data, (py * image.width + px) * 4) >= threshold) {
              if (++gap > speck) break;
              continue;
            }
            gap = 0;
            radius = r;
          }
          radii.push(radius);
        }
        const radialRatio = Math.min(...radii) / Math.max(...radii);
        if (radialRatio > 0.88 || radialRatio < 0.35) continue;
        candidates.push({
          point,
          distance: Math.hypot(point.x - p.x, point.y - p.y),
        });
      }
    candidates.sort((a, b) => a.distance - b.distance);
    if (!candidates.length)
      throw new Error(
        "Keep all four corner squares visible. Retake the photo.",
      );
    return candidates.slice(0, Math.max(1, limit)).map((candidate) => candidate.point);
  });
}
/** Register the printed circle grid locally before measuring its interiors.
 * Phone/print distortion can leave rows several pixels off after page calibration.
 * A common row offset preserves A-D ordering and cannot chase an isolated pencil mark.
 */
export function bubbleRowOffset(image: Raster, row: number, choices: number, base: Point = { x: 0, y: 0 }): Point {
  return scoredRowOffset(image, row, choices, base).offset;
}
function scoredRowOffset(image: Raster, row: number, choices: number, base: Point): { offset: Point; score: number } {
  const ring = Array.from({ length: 32 }, (_, i) => {
    const angle = i * Math.PI * 2 / 32;
    return [8, 11, 12, 13, 16].map((radius) => ({
      x: Math.round(Math.cos(angle) * radius),
      y: Math.round(Math.sin(angle) * radius),
    }));
  });
  let best = { x: 0, y: 0 }, bestScore = 0;
  for (let dy = -8; dy <= 8; dy++)
    for (let dx = -8; dx <= 8; dx++) {
      let score = 0, supported = 0;
      for (let choice = 0; choice < choices; choice++) {
        const p = bubblePosition(row, choice);
        let circleScore = 0;
        for (const samples of ring) {
          const values = samples.map((v) => luminance(
            image.data, ((p.y + base.y + dy + v.y) * image.width + p.x + base.x + dx + v.x) * 4,
          ));
          // Printed annulus darker than its surroundings, including a filled circle.
          circleScore += 0.25 * values[0] + 0.75 * values[4]
            - (values[1] + values[2] + values[3]) / 3;
        }
        if (circleScore / (ring.length * 255) >= 0.025) supported++;
        score += circleScore;
      }
      if (supported < Math.max(2, Math.ceil(choices / 2))) continue;
      score /= choices * ring.length * 255;
      score -= (dx * dx + dy * dy) * 0.00003;
      if (score > bestScore) { bestScore = score; best = { x: dx, y: dy }; }
    }
  // Low-outline fixtures or genuinely unreadable rows cannot invent a location.
  return bestScore >= 0.025
    ? { offset: { x: base.x + best.x, y: base.y + best.y }, score: bestScore }
    : { offset: base, score: 0 };
}
/** Refine each printed circle after row registration. Photographed rows can slope
 * or change spacing slightly, so one shared translation does not centre A-D.
 * Only a circular outline with broad angular support may move the sampling core;
 * isolated pencil strokes must not pull it towards a stray mark.
 */
export function bubbleCentre(image: Raster, expected: Point): Point {
  let best = expected, bestScore = 0.06;
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      let score = 0, supported = 0;
      for (let i = 0; i < 32; i++) {
        const angle = i * Math.PI * 2 / 32;
        const sample = (radius: number) => {
          const x = Math.round(expected.x + dx + Math.cos(angle) * radius);
          const y = Math.round(expected.y + dy + Math.sin(angle) * radius);
          return luminance(image.data, (y * image.width + x) * 4);
        };
        const contrast = (0.25 * sample(8) + 0.75 * sample(16)
          - (sample(11) + sample(12) + sample(13)) / 3) / 255;
        if (contrast >= 0.06) supported++;
        score += contrast;
      }
      if (supported < 20) continue;
      score = score / 32 - (dx * dx + dy * dy) * 0.0003;
      if (score > bestScore) {
        bestScore = score;
        best = { x: expected.x + dx, y: expected.y + dy };
      }
    }
  return best;
}
/** Interior-only measurements exclude printed outlines. Local paper brightness handles mild shadows. */
export function bubbleCoverage(image: Raster, p: Point): number {
  const background: number[] = [];
  for (let y = -18; y <= 18; y++)
    for (let x = -18; x <= 18; x++)
      if (x * x + y * y >= 225 && x * x + y * y <= 324) {
        background.push(luminance(
          image.data,
          ((p.y + y) * image.width + p.x + x) * 4,
        ));
      }
  // Stray pencil outside the circle must not darken the paper reference.
  background.sort((a, b) => a - b);
  const paper = background[Math.floor(background.length * 0.75)];
  if (paper < 95)
    throw new Error("A dark shadow covers the answers. Retake in even light.");
  let marked = 0,
    count = 0;
  // Measure contrast against local paper, including medium-grey graphite.
  // Very light erasures remain below this contrast and require review.
  const threshold = Math.min(205, paper - Math.max(30, paper * 0.2));
  for (let y = -7; y <= 7; y++)
    for (let x = -7; x <= 7; x++)
      if (x * x + y * y <= 49) {
        count++;
        if (
          luminance(image.data, ((p.y + y) * image.width + p.x + x) * 4) <
          threshold
        )
          marked++;
      }
  return marked / count;
}
/** A "blank" row with one bubble this much greyer than paper, and this far
 * ahead of the next bubble, is sent for review. Simulated sheets (24 Dec 2026):
 * empty rows led by at most 0.010, missed faint marks by at least 0.135.
 */
export const FAINT_SHADE = 0.06;
export const FAINT_LEAD = 0.05;
/** How much darker a bubble's inside is than the paper around it, from 0 to 1.
 * Coverage counts pixels that are clearly dark, so soft pencil on a pale or
 * photocopied page can score zero. The average shade still shows it.
 */
export function bubbleShade(image: Raster, p: Point): number {
  const background: number[] = [];
  for (let y = -18; y <= 18; y++)
    for (let x = -18; x <= 18; x++)
      if (x * x + y * y >= 225 && x * x + y * y <= 324)
        background.push(luminance(image.data, ((p.y + y) * image.width + p.x + x) * 4));
  background.sort((a, b) => a - b);
  const paper = background[Math.floor(background.length * 0.75)];
  let total = 0, count = 0;
  for (let y = -7; y <= 7; y++)
    for (let x = -7; x <= 7; x++)
      if (x * x + y * y <= 49) {
        count++;
        total += luminance(image.data, ((p.y + y) * image.width + p.x + x) * 4);
      }
  return paper > 0 ? Math.max(0, (paper - total / count) / paper) : 0;
}
export function classifyBubbles(coverage: number[]): DetectedRow {
  if (
    coverage.length < 2 ||
    coverage.length > 4 ||
    coverage.some((v) => !Number.isFinite(v) || v < 0 || v > 1)
  )
    throw new Error("Invalid bubble measurements.");
  const sorted = coverage.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v),
    first = sorted[0],
    second = sorted[1];
  if (first.v < 0.06) return { choice: null, state: "blank", coverage };
  if (second.v >= 0.22) return { choice: null, state: "multiple", coverage };
  // Accept uneven shading only when a substantial single mark dominates.
  // Two substantial marks are always reviewed, even if one is darker.
  if (
    first.v >= 0.4 &&
    second.v <= 0.12 &&
    first.v - second.v >= 0.3
  )
    return { choice: first.i, state: "clear", coverage };
  return { choice: null, state: "uncertain", coverage };
}
/** Register a whole printed column before the small local row correction.
 * Scoring every numbered row together prevents snapping Q12 to Q11/Q13 when
 * the nominal row falls between two circles. Missing end rows penalise a
 * one-row phase shift. No isolated filled answer determines this translation.
 */
function columnOffset(image: Raster, questions: ScanQuestion[], start: number, end: number): Point {
  if (end - start < 3) return { x: 0, y: 0 };
  let best = { x: 0, y: 0 }, bestSupport = 0, bestScore = -Infinity;
  for (let dy = -32; dy <= 32; dy += 2)
    for (let dx = -12; dx <= 12; dx += 2) {
      let supportedRows = 0, total = 0;
      for (let row = start; row < end; row++) {
        let supportedChoices = 0, rowScore = 0;
        for (let choice = 0; choice < questions[row].options.length; choice++) {
          const p = bubblePosition(row, choice);
          let outline = 0;
          for (let i = 0; i < 16; i++) {
            const angle = i * Math.PI * 2 / 16;
            const sample = (radius: number) => luminance(image.data,
              ((Math.round(p.y + dy + Math.sin(angle) * radius)) * image.width
                + Math.round(p.x + dx + Math.cos(angle) * radius)) * 4);
            outline += 0.25 * sample(8) + 0.75 * sample(16)
              - (sample(11) + sample(12) + sample(13)) / 3;
          }
          outline /= 16 * 255;
          if (outline >= 0.04) supportedChoices++;
          rowScore += outline;
        }
        if (supportedChoices >= Math.max(2, Math.ceil(questions[row].options.length / 2))) supportedRows++;
        total += rowScore / questions[row].options.length;
      }
      total /= end - start;
      total -= (dx * dx + dy * dy) * 0.000005;
      if (supportedRows > bestSupport || (supportedRows === bestSupport && total > bestScore)) {
        bestSupport = supportedRows; bestScore = total; best = { x: dx, y: dy };
      }
    }
  return bestSupport >= Math.ceil((end - start) * 0.7) ? best : { x: 0, y: 0 };
}
const registrations = new WeakMap<Raster, Map<string, Point[][]>>();
/** Detection and review previews use exactly the same registered centres. */
/** A curled page squeezes a row unevenly, and a shadow beside one circle can
 * pull its centre onto the outline. The circles in a row lie on a straight,
 * evenly spaced line, so a circle that sits off the line its neighbours
 * agree on is centred again from where they say it is.
 */
function alignRow(image: Raster, points: Point[]): Point[] {
  if (points.length < 3) return points;
  const out = [...points];
  for (let i = 0; i < out.length; i++) {
    const others = out.map((p, k) => ({ p, k })).filter(({ k }) => k !== i);
    // Least-squares line through the other circles: position = a + b * index.
    const n = others.length;
    const mean = (f: (o: { p: Point; k: number }) => number) => others.reduce((t, o) => t + f(o), 0) / n;
    const mk = mean((o) => o.k), mx = mean((o) => o.p.x), my = mean((o) => o.p.y);
    const vk = mean((o) => (o.k - mk) ** 2);
    const bx = mean((o) => (o.k - mk) * (o.p.x - mx)) / vk;
    const by = mean((o) => (o.k - mk) * (o.p.y - my)) / vk;
    const predicted = { x: mx + bx * (i - mk), y: my + by * (i - mk) };
    if (Math.hypot(out[i].x - predicted.x, out[i].y - predicted.y) <= 4) continue;
    const retried = bubbleCentre(image, { x: Math.round(predicted.x), y: Math.round(predicted.y) });
    out[i] = Math.hypot(retried.x - predicted.x, retried.y - predicted.y) <= 4
      ? retried : { x: Math.round(predicted.x), y: Math.round(predicted.y) };
  }
  return out;
}
export function registeredBubbleCentres(image: Raster, questions: ScanQuestion[]): Point[][] {
  const key = questions.map((q) => q.options.length).join(",");
  let cache = registrations.get(image);
  if (!cache) { cache = new Map(); registrations.set(image, cache); }
  const cached = cache.get(key);
  if (cached) return cached;
  const offsets = [columnOffset(image, questions, 0, Math.min(20, questions.length)),
    columnOffset(image, questions, 20, questions.length)];
  // A hand-held, curled or folded page bends a column, so one offset for the
  // whole column can leave its top or bottom rows half a row out. The first
  // and last few rows are registered on their own (nothing is printed above
  // the first row or below the last, so a block there cannot slip by a row),
  // and the column is then followed one row at a time from each end; each
  // search reaches only 8 px, so a row can never jump onto its neighbour.
  // Every row keeps whichever of the three fits its printed circles best.
  const follow = new Map<number, { offset: Point; score: number }[]>();
  for (const [column, from, to] of [[0, 0, Math.min(20, questions.length)], [1, 20, questions.length]] as const) {
    if (to - from < 6) continue;
    const top = columnOffset(image, questions, from, from + 5);
    const bottom = columnOffset(image, questions, to - 5, to);
    let previous = top;
    for (let row = from; row < to; row++) {
      const fit = scoredRowOffset(image, row, questions[row].options.length, previous);
      follow.set(row, [fit]);
      if (fit.score > 0) previous = fit.offset;
    }
    previous = bottom;
    for (let row = to - 1; row >= from; row--) {
      const fit = scoredRowOffset(image, row, questions[row].options.length, previous);
      follow.get(row)!.push(fit);
      if (fit.score > 0) previous = fit.offset;
    }
  }
  const centres = questions.map((q, row) => {
    const column = row < 20 ? 0 : 1;
    const direct = scoredRowOffset(image, row, q.options.length, offsets[column]);
    let best = direct;
    for (const fit of follow.get(row) ?? [])
      if (fit.score > best.score * 1.15 + 0.005) best = fit;
    const offset = best.offset;
    const row_ = q.options.map((_, choice) => {
      const p = bubblePosition(row, choice);
      return bubbleCentre(image, { x: p.x + offset.x, y: p.y + offset.y });
    });
    return alignRow(image, row_);
  });
  cache.set(key, centres);
  return centres;
}
/** Individual 32px-high crops cannot include the adjacent 39px-spaced row. */
export function bubblePreviewSamples(centres: Point[]) {
  return centres.map((p) => ({ x: p.x - 24, y: p.y - 16, width: 48, height: 32 }));
}

export function readBubbles(
  image: Raster,
  questions: ScanQuestion[],
): Record<string, DetectedRow> {
  if (
    image.width !== LAYOUT.width ||
    image.height !== LAYOUT.height ||
    questions.length < 1 ||
    questions.length > 40
  )
    throw new Error("Unsupported sheet layout.");
  const centres = registeredBubbleCentres(image, questions);
  return Object.fromEntries(questions.map((q, row) => {
    const detected = classifyBubbles(centres[row].map((p) => bubbleCoverage(image, p)));
    // A row that looks blank is only accepted as blank when no bubble is
    // noticeably greyer than the others in its row. Soft pencil on a pale or
    // photocopied page fills no pixel past the coverage threshold, yet it
    // shades one bubble; that row goes to the teacher instead of being saved
    // as blank. Blur and shadow darken every bubble in a row alike, so the
    // lead over the next bubble is what counts.
    if (detected.state === "blank") {
      const shade = centres[row].map((p) => bubbleShade(image, p)).sort((a, b) => b - a);
      if (shade[0] >= FAINT_SHADE && shade[0] - shade[1] >= FAINT_LEAD)
        return [q.questionId, { ...detected, state: "uncertain" as const }];
    }
    return [q.questionId, detected];
  }));
}


