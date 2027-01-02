// Blaze, built in code (IELTS Visual & UX Bible 14.2): a smooth flame body shaped from the outline of the owner's
// artwork, a painted face, stubby arms and legs, hand-timed moves and a layer of effects that answers each beat.
// There is no model file to download. Plain JavaScript with types in blazeModel.d.ts.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---- Body shape: distance from the body centre to the skin in a given direction. ----
const CENTRE = new THREE.Vector3(0, 0.03, 0);
// The outline of the artwork, as (angle from straight up, distance from the centre): a tall drop that swells
// low down and rises into one long tongue of flame.
const OUTLINE = [
  [0.000, 1.74], [0.021, 1.60], [0.045, 1.45], [0.070, 1.33], [0.120, 1.18], [0.188, 1.07], [0.300, 0.95], [0.427, 0.87], [0.60, 0.81],
  [0.813, 0.775], [1.20, 0.755], [1.56, 0.78], [1.885, 0.80], [2.25, 0.74], [2.70, 0.63], [Math.PI, 0.58],
];
function outlineRadius(a) {
  // smooth curve through the points (Catmull-Rom on uneven spacing is close enough here)
  let i = 0; while (i < OUTLINE.length - 2 && a > OUTLINE[i + 1][0]) i += 1;
  const p0 = OUTLINE[Math.max(0, i - 1)], p1 = OUTLINE[i], p2 = OUTLINE[i + 1], p3 = OUTLINE[Math.min(OUTLINE.length - 1, i + 2)];
  const t = clamp01((a - p1[0]) / (p2[0] - p1[0]));
  const m1 = (p2[1] - p0[1]) / Math.max(1e-4, p2[0] - p0[0]) * (p2[0] - p1[0]);
  const m2 = (p3[1] - p1[1]) / Math.max(1e-4, p3[0] - p1[0]) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
// The two small tongues at the shoulders.
const LOBES = [
  { dir: new THREE.Vector3(-Math.sin(0.53), Math.cos(0.53), 0).normalize(), amp: 0.33, w: 0.092, round: 0.06 },
  { dir: new THREE.Vector3(Math.sin(0.53), Math.cos(0.53), 0).normalize(), amp: 0.33, w: 0.092, round: 0.06 },
];
export function bodyRadius(d) {
  const a = Math.acos(THREE.MathUtils.clamp(d.y, -1, 1));
  // the tip is a rounded point, not a needle
  let r = outlineRadius(Math.sqrt(a * a + 0.034 * 0.034));
  // a little flatter front to back around the belly
  r *= 1 - 0.10 * d.z * d.z;
  for (const l of LOBES) {
    const b = Math.acos(THREE.MathUtils.clamp(d.dot(l.dir), -1, 1));
    r += l.amp * Math.exp(-(Math.sqrt(b * b + l.round * l.round) - l.round) / l.w);
  }
  return r;
}
const tmpDir = new THREE.Vector3();
/** The point on the skin in front of (x, y): where the face parts sit. */
export function skinPoint(x, y, out = new THREE.Vector3()) {
  let z = 0.7;
  for (let i = 0; i < 12; i += 1) {
    tmpDir.set(x - CENTRE.x, y - CENTRE.y, z).normalize();
    const r = bodyRadius(tmpDir);
    const planar = Math.hypot(x - CENTRE.x, y - CENTRE.y);
    z = Math.sqrt(Math.max(0.0001, r * r - planar * planar));
  }
  return out.set(x, y, z + CENTRE.z);
}
function skinNormal(x, y) {
  const e = 0.01; const p = skinPoint(x, y); const px = skinPoint(x + e, y); const py = skinPoint(x, y + e);
  return px.sub(p).cross(py.sub(p)).normalize();
}

// ---- Skin material: a warm glowing core that turns deep orange towards the edges, with a soft shine. ----
const SKIN_VERT = /* glsl */`
  uniform float uTime; uniform float uWobble; uniform vec2 uBend;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main() {
    vec3 p = position;
    // The flame is alive: the higher a point is, the more it sways.
    float h = smoothstep(0.55, 1.75, p.y);
    p.x += h * uWobble * (sin(uTime * 2.3 + p.y * 2.2) * 0.075 + sin(uTime * 3.7 + p.y * 4.0) * 0.03);
    p.z += h * uWobble * sin(uTime * 1.9 + p.y * 2.6 + 1.3) * 0.05;
    // the top of the flame trails behind fast moves and whips back
    float lag = smoothstep(0.15, 1.7, p.y); lag *= lag;
    p.x += uBend.x * lag; p.z += uBend.y * lag; p.y -= (abs(uBend.x) + abs(uBend.y)) * lag * 0.25;
    vP = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const SKIN_FRAG = /* glsl */`
  uniform vec3 uCore; uniform vec3 uMid; uniform vec3 uRim; uniform vec3 uDeep; uniform float uLimb; uniform float uDim; uniform float uFlash;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main() {
    vec3 N = normalize(vN); vec3 V = normalize(vV);
    float facing = clamp(dot(N, V), 0.0, 1.0);
    float edge = 1.0 - facing;
    // the glow lives in the face: cream there, orange around it, deeper towards the tips and the outline
    float glow = exp(-(pow(vP.x / 0.64, 2.0) + pow((vP.y + 0.08) / 0.52, 2.0))) * smoothstep(-0.1, 0.45, vP.z) * (1.0 - uLimb);
    float tip = smoothstep(0.45, 1.55, vP.y) * (1.0 - uLimb);
    vec3 col = mix(uRim, uMid, clamp(pow(facing, 1.25) * (1.0 - tip * 0.55) + glow * 0.5, 0.0, 1.0) * (1.0 - uLimb * 0.45));
    col = mix(col, uCore, clamp(glow * pow(facing, 0.6) * 1.05, 0.0, 1.0));
    col = mix(col, uDeep, smoothstep(0.55, 1.0, edge) * 0.55 + tip * 0.18);
    // soft light from the upper left, never dark: this is a flame
    vec3 L = normalize(vec3(-0.45, 0.75, 0.6));
    float wrap = dot(N, L) * 0.5 + 0.5;
    col *= 0.86 + 0.20 * wrap;
    vec3 H = normalize(L + V);
    float nh = max(dot(N, H), 0.0);
    col += vec3(1.0, 0.96, 0.86) * (pow(nh, 22.0) * 0.22 + pow(nh, 140.0) * 0.30) * (1.0 - uLimb * 0.3);
    // a thin warm light just inside the outline, as in the artwork
    col += uMid * pow(edge, 4.0) * 0.16;
    col = mix(col, col * vec3(0.72, 0.74, 0.86), uDim);
    // a beat of white heat on an impact
    col = mix(col, vec3(1.0, 0.95, 0.72), uFlash * (0.16 + 0.5 * pow(edge, 1.5)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
const PALETTES = {
  fire: { core: '#fff2b4', mid: '#ffa726', rim: '#ff7416', deep: '#ee4a0e' },
  blue: { core: '#f2fbff', mid: '#8fdcff', rim: '#2f8bff', deep: '#2450d8' },
};
function skinMaterial(palette, limb) {
  const c = PALETTES[palette] || PALETTES.fire;
  return new THREE.ShaderMaterial({
    vertexShader: SKIN_VERT, fragmentShader: SKIN_FRAG,
    uniforms: {
      uTime: { value: 0 }, uBend: { value: new THREE.Vector2() }, uWobble: { value: limb ? 0 : 1 }, uLimb: { value: limb ? 1 : 0 }, uDim: { value: 0 }, uFlash: { value: 0 },
      uCore: { value: new THREE.Color(c.core) }, uMid: { value: new THREE.Color(c.mid) }, uRim: { value: new THREE.Color(c.rim) }, uDeep: { value: new THREE.Color(c.deep) },
    },
  });
}

// ---- Painted face parts (drawn once on small canvases, crisp at any size). ----
function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function eyeTexture(palette) {
  return canvasTexture(256, (g, s) => {
    const cx = s / 2, cy = s / 2;
    // white of the eye with a soft shadow under the lid
    g.beginPath(); g.ellipse(cx, cy, s * 0.46, s * 0.48, 0, 0, TAU);
    const w = g.createLinearGradient(0, cy - s * 0.48, 0, cy + s * 0.48); w.addColorStop(0, '#cfd6e6'); w.addColorStop(0.28, '#ffffff'); w.addColorStop(1, '#fff7ee');
    g.fillStyle = w; g.fill();
    g.save(); g.clip();
    // iris
    const ir = s * 0.36, iy = cy + s * 0.03;
    const i = g.createRadialGradient(cx, iy + ir * 0.45, ir * 0.1, cx, iy, ir);
    if (palette === 'blue') { i.addColorStop(0, '#7df0ff'); i.addColorStop(0.5, '#1c8fe8'); i.addColorStop(1, '#0a2a78'); }
    else { i.addColorStop(0, '#5fb8ff'); i.addColorStop(0.5, '#2464d8'); i.addColorStop(1, '#0d1f6b'); }
    g.beginPath(); g.arc(cx, iy, ir, 0, TAU); g.fillStyle = i; g.fill();
    g.lineWidth = s * 0.018; g.strokeStyle = '#0a1550'; g.stroke();
    // pupil
    g.beginPath(); g.arc(cx, iy - ir * 0.05, ir * 0.50, 0, TAU); g.fillStyle = '#060b2c'; g.fill();
    // light from below inside the iris
    const glow = g.createRadialGradient(cx, iy + ir * 0.62, 0, cx, iy + ir * 0.62, ir * 0.6); glow.addColorStop(0, 'rgba(150,225,255,0.85)'); glow.addColorStop(1, 'rgba(150,225,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(cx, iy, ir * 0.96, 0, TAU); g.fill();
    // highlights
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - ir * 0.36, iy - ir * 0.40, ir * 0.27, 0, TAU); g.fill();
    g.beginPath(); g.arc(cx + ir * 0.40, iy + ir * 0.34, ir * 0.11, 0, TAU); g.fill();
    g.restore();
    // upper lid line
    g.beginPath(); g.ellipse(cx, cy, s * 0.46, s * 0.48, 0, Math.PI * 1.08, Math.PI * 1.92); g.lineWidth = s * 0.05; g.lineCap = 'round'; g.strokeStyle = '#5a2a12'; g.stroke();
  });
}
function happyEyeTexture() {
  return canvasTexture(256, (g, s) => {
    g.beginPath(); g.moveTo(s * 0.14, s * 0.60); g.quadraticCurveTo(s * 0.5, s * 0.16, s * 0.86, s * 0.60);
    g.lineWidth = s * 0.085; g.lineCap = 'round'; g.strokeStyle = '#5a2a12'; g.stroke();
  });
}
function blushTexture() {
  return canvasTexture(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,112,48,0.85)'); r.addColorStop(0.55, 'rgba(255,112,48,0.55)'); r.addColorStop(1, 'rgba(255,112,48,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
}
function mouthTexture(kind) {
  return canvasTexture(256, (g, s) => {
    const cx = s / 2, cy = s / 2; g.lineCap = 'round'; g.lineJoin = 'round';
    const inside = () => { const m = g.createLinearGradient(0, cy - s * 0.2, 0, cy + s * 0.3); m.addColorStop(0, '#7a1c10'); m.addColorStop(1, '#c2391d'); return m; };
    if (kind === 'smile') {
      g.beginPath(); g.moveTo(cx - s * 0.36, cy - s * 0.10); g.quadraticCurveTo(cx, cy - s * 0.02, cx + s * 0.36, cy - s * 0.10);
      g.quadraticCurveTo(cx + s * 0.30, cy + s * 0.30, cx, cy + s * 0.30); g.quadraticCurveTo(cx - s * 0.30, cy + s * 0.30, cx - s * 0.36, cy - s * 0.10); g.closePath();
      g.fillStyle = inside(); g.fill();
      g.save(); g.clip(); g.fillStyle = '#ff8a6a'; g.beginPath(); g.ellipse(cx, cy + s * 0.32, s * 0.2, s * 0.13, 0, 0, TAU); g.fill(); g.restore();
    } else if (kind === 'open') {
      g.beginPath(); g.moveTo(cx - s * 0.38, cy - s * 0.16); g.quadraticCurveTo(cx, cy - s * 0.10, cx + s * 0.38, cy - s * 0.16);
      g.bezierCurveTo(cx + s * 0.36, cy + s * 0.46, cx - s * 0.36, cy + s * 0.46, cx - s * 0.38, cy - s * 0.16); g.closePath();
      g.fillStyle = inside(); g.fill();
      g.save(); g.clip(); g.fillStyle = '#ff8a6a'; g.beginPath(); g.ellipse(cx, cy + s * 0.36, s * 0.24, s * 0.17, 0, 0, TAU); g.fill(); g.restore();
    } else if (kind === 'sad') {
      g.beginPath(); g.moveTo(cx - s * 0.26, cy + s * 0.12); g.quadraticCurveTo(cx, cy - s * 0.10, cx + s * 0.26, cy + s * 0.12);
      g.lineWidth = s * 0.075; g.strokeStyle = '#8a2a14'; g.stroke();
    } else { // 'oh'
      g.beginPath(); g.ellipse(cx, cy + s * 0.04, s * 0.15, s * 0.19, 0, 0, TAU); g.fillStyle = inside(); g.fill();
    }
  });
}
function decal(texture, w, h, x, y, lift = 0.012) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 6), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  // bend the little plane onto the skin so it does not float at the edges
  const pos = m.geometry.attributes.position; const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) { skinPoint(x + pos.getX(i), y + pos.getY(i), p); pos.setXYZ(i, p.x - x, p.y - y, p.z + lift); }
  pos.needsUpdate = true; m.position.set(x, y, 0); m.renderOrder = 2;
  return m;
}

// ---- Effects: small, short-lived pieces of light and dust that answer each beat of a move. ----
function softDot(inner, outer) {
  return canvasTexture(96, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, inner); r.addColorStop(0.35, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, s, s); });
}
function ringTexture() {
  return canvasTexture(256, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, s * 0.30, s / 2, s / 2, s * 0.5); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,0.95)'); r.addColorStop(0.8, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
}
function streakTexture() {
  return canvasTexture(64, (g, s) => { const r = g.createLinearGradient(0, 0, 0, s); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(s * 0.38, 0, s * 0.24, s); });
}
function arcTexture() {
  return canvasTexture(128, (g, s) => { g.beginPath(); g.arc(s * 0.5, s * 0.95, s * 0.72, Math.PI * 1.18, Math.PI * 1.82); g.lineWidth = s * 0.09; g.lineCap = 'round'; g.strokeStyle = '#ffffff'; g.stroke(); });
}
function createFx(root, palette, amount) {
  // `amount` thins the effects out on the Light setting: fewer pieces, same beats
  const n = (count) => Math.max(2, Math.round(count * amount));
  const warm = palette === 'blue' ? ['#e8f8ff', '#7fd0ff', '#3b8cff'] : ['#fff3c4', '#ffb23a', '#ff6a1a'];
  const tex = { ember: softDot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), dust: softDot('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), ring: ringTexture(), streak: streakTexture(), arc: arcTexture() };
  const group = new THREE.Group(); root.add(group);
  const live = [];
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.dust, color: warm[1], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(3.3, 3.7, 1); halo.position.set(0, 0.25, -0.6); halo.renderOrder = -1; group.add(halo);
  let haloPulse = 0;
  function sprite(kind, color, additive) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[kind], color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    group.add(m); return m;
  }
  function flat(kind, color) { // lies on the ground
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[kind], color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; group.add(m); return m;
  }
  const add = (p) => { p.age = 0; live.push(p); return p; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const api = {
    /** dust rolling out along the ground, left and right */
    dust(x = 0, power = 1) {
      for (let i = 0, c = n(10); i < c; i += 1) { const side = i % 2 ? 1 : -1; const o = sprite('dust', '#ffe9c9', false); o.position.set(x + side * rnd(0.1, 0.35), -0.93, rnd(-0.1, 0.35)); add({ o, life: rnd(0.38, 0.6), vx: side * rnd(1.4, 2.9) * power, vy: rnd(0.25, 0.8), drag: 4.2, size0: rnd(0.16, 0.26), size1: rnd(0.42, 0.7) * power, fade: 0.75 }); }
    },
    /** a ring of light racing out across the ground */
    ring(x = 0, power = 1, y = -0.97) { const o = flat('ring', warm[1]); o.position.set(x, y, 0.05); add({ o, life: 0.42, size0: 0.5, size1: 3.4 * power, fade: 0.9, flatRing: true }); },
    /** sparks thrown out from a point */
    burst(x, y, z = 0.4, count = 14, power = 1, up = 0.3) {
      count = n(count);
      for (let i = 0; i < count; i += 1) { const a = (i / count) * TAU + rnd(-0.2, 0.2); const sp = rnd(1.6, 3.6) * power; const o = sprite('ember', i % 3 ? warm[1] : warm[0], true); o.position.set(x, y, z); add({ o, life: rnd(0.35, 0.7), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + up * 2, vz: rnd(-0.4, 0.4), drag: 3.0, gravity: 3.2, size0: rnd(0.09, 0.16), size1: 0.02, fade: 1 }); }
    },
    /** embers shooting upward like a fountain */
    fountain(x = 0, power = 1) {
      for (let i = 0, c = n(18); i < c; i += 1) { const o = sprite('ember', i % 2 ? warm[1] : warm[2], true); o.position.set(x + rnd(-0.5, 0.5), rnd(-0.2, 0.9), rnd(-0.2, 0.4)); add({ o, life: rnd(0.5, 0.95), vx: rnd(-1.1, 1.1), vy: rnd(2.2, 4.4) * power, drag: 1.6, gravity: 2.4, size0: rnd(0.08, 0.15), size1: 0.02, fade: 1 }); }
    },
    /** thin lines of speed under a leap */
    speedLines(x = 0) {
      for (let i = 0, c = n(7); i < c; i += 1) { const o = sprite('streak', warm[0], true); o.position.set(x + rnd(-0.55, 0.55), rnd(-0.7, -0.1), rnd(-0.1, 0.3)); add({ o, life: rnd(0.16, 0.26), vy: -rnd(2.5, 4.5), sizeX: rnd(0.05, 0.09), size0: rnd(0.5, 0.9), size1: rnd(0.9, 1.4), fade: 0.85, stretch: true }); }
    },
    /** a short curved stroke beside a fast hand or a shaking head */
    swish(x, y, z, turn = 0, size = 0.5, mirror = 1) { const o = sprite('arc', warm[0], true); o.position.set(x, y, z); o.material.rotation = turn; add({ o, life: 0.24, size0: size * 0.8, size1: size * 1.25, sizeXMul: mirror, fade: 0.95 }); },
    /** grey-blue wisps leaving a flame that is going cold */
    smoke(x = 0) { const o = sprite('dust', '#9fb0d8', false); o.position.set(x + rnd(-0.15, 0.15), 1.25, 0.1); add({ o, life: rnd(1.2, 1.7), vx: rnd(-0.12, 0.12), vy: rnd(0.35, 0.6), size0: 0.14, size1: rnd(0.4, 0.55), fade: 0.35, sway: rnd(0, TAU) }); },
    /** the glow behind him swells for a moment */
    flare(amount = 1) { haloPulse = Math.max(haloPulse, amount); },
    update(t, dt, restGlow) {
      haloPulse = Math.max(0, haloPulse - dt * 2.6);
      halo.material.opacity = restGlow * (0.26 + Math.sin(t * 9) * 0.02) + haloPulse * 0.42; const hs = 1 + haloPulse * 0.22; halo.scale.set(3.3 * hs, 3.7 * hs, 1);
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const p = live[i]; p.age += dt; const u = p.age / p.life;
        if (u >= 1) { group.remove(p.o); p.o.material.dispose(); p.o.geometry?.dispose?.(); live.splice(i, 1); continue; }
        const k = Math.exp(-(p.drag || 0) * dt);
        if (p.vx) { p.vx *= k; p.o.position.x += p.vx * dt; } if (p.vz) { p.o.position.z += p.vz * dt; }
        if (p.vy !== undefined) { p.vy = p.vy * k - (p.gravity || 0) * dt; p.o.position.y += p.vy * dt; }
        if (p.sway !== undefined) p.o.position.x += Math.sin(t * 2 + p.sway) * dt * 0.12;
        const size = lerp(p.size0, p.size1, 1 - Math.pow(1 - u, 2.2));
        if (p.flatRing) p.o.scale.set(size, size * 0.8, 1);
        else if (p.stretch) p.o.scale.set(p.sizeX, size, 1);
        else p.o.scale.set(size * (p.sizeXMul || 1), size, 1);
        p.o.material.opacity = p.fade * (1 - Math.pow(u, 1.6));
      }
    },
    dispose() { for (const p of live) { p.o.material.dispose(); } Object.values(tex).forEach((x) => x.dispose()); },
  };
  // a ring of fire that trails him while he spins
  const trail = []; for (let i = 0; i < 16; i += 1) { const o = sprite('ember', i % 2 ? warm[1] : warm[2], true); o.visible = false; trail.push(o); }
  api.spinTrail = (angle, speed, x, y) => {
    const on = Math.abs(speed) > 4;
    trail.forEach((o, i) => { o.visible = on; if (!on) return; const a = angle - i * 0.23 * Math.sign(speed); const f = 1 - i / trail.length; o.position.set(x + Math.sin(a) * 1.02, y + 0.15 + Math.sin(a * 2 + i) * 0.28 - i * 0.02, Math.cos(a) * 1.02); const sz = 0.26 * f + 0.05; o.scale.set(sz, sz, 1); o.material.opacity = f * Math.min(1, Math.abs(speed) / 12); });
  };
  return api;
}

function limb(radiusTop, radiusEnd, length, material) {
  // a soft capsule that narrows a little, pointing down from its pivot
  const pts = []; const n = 14;
  for (let i = 0; i <= n; i += 1) { const t = i / n; const a = t * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * radiusEnd, -length - radiusEnd * 0.9 + (1 - Math.cos(a)) * radiusEnd * 0.9 + 0)); }
  const shaft = []; for (let i = 0; i <= 6; i += 1) { const t = i / 6; shaft.push(new THREE.Vector2(lerp(radiusEnd, radiusTop, t), lerp(-length, 0, t))); }
  const profile = [...pts.map((p) => new THREE.Vector2(p.x, -length - radiusEnd * 0.9 + (p.y + length + radiusEnd * 0.9))), ...shaft.slice(1)];
  const g = new THREE.LatheGeometry(profile, 24); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/**
 * Build Blaze. Feet stand on y = -1 and the flame tip reaches about y = 1.65.
 * Returns the object and `update(t, dt)`; `play(move)` starts a move; `setMood(mood)` sets the resting mood.
 */
export function createBlaze({ palette = 'fire', effects = 1, onBeat = null } = {}) {
  const root = new THREE.Group();
  const skin = skinMaterial(palette, false); const limbSkin = skinMaterial(palette, true);
  const mats = [skin, limbSkin];

  // everything that squashes and leans together
  const torso = new THREE.Group(); root.add(torso);
  // A sphere whose rings crowd towards the top, where the flame is thin and needs the detail.
  const W = 96, Hh = 110; const verts = []; const index = []; const d = new THREE.Vector3();
  for (let iy = 0; iy <= Hh; iy += 1) {
    const v = iy / Hh; const theta = Math.PI * (0.35 * v + 0.65 * v * v);
    for (let ix = 0; ix <= W; ix += 1) {
      const phi = (ix / W) * TAU;
      d.set(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
      const r = bodyRadius(d); verts.push(CENTRE.x + d.x * r, CENTRE.y + d.y * r, CENTRE.z + d.z * r);
    }
  }
  for (let iy = 0; iy < Hh; iy += 1) for (let ix = 0; ix < W; ix += 1) {
    const a0 = iy * (W + 1) + ix, b0 = a0 + W + 1;
    if (iy > 0) index.push(a0, b0, a0 + 1); if (iy < Hh - 1) index.push(a0 + 1, b0, b0 + 1);
  }
  const sphere = new THREE.BufferGeometry(); sphere.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); sphere.setIndex(index);
  sphere.computeVertexNormals();
  // the seam and the two poles share positions: give them shared normals so no line shows
  { const n = sphere.attributes.normal; const v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let iy = 0; iy <= Hh; iy += 1) { const a0 = iy * (W + 1), b0 = a0 + W; v.fromBufferAttribute(n, a0).add(w.fromBufferAttribute(n, b0)).normalize(); n.setXYZ(a0, v.x, v.y, v.z); n.setXYZ(b0, v.x, v.y, v.z); }
    for (let ix = 0; ix <= W; ix += 1) { n.setXYZ(ix, 0, 1, 0); n.setXYZ(Hh * (W + 1) + ix, 0, -1, 0); } }
  const body = new THREE.Mesh(sphere, skin); torso.add(body);

  // face
  const face = new THREE.Group(); torso.add(face);
  const eyeTex = eyeTexture(palette); const eyes = [];
  const happyTex = happyEyeTexture(); const happyEyes = [];
  for (const side of [-1, 1]) { const e = decal(eyeTex, 0.42, 0.45, side * 0.35, 0.11, 0.016); face.add(e); eyes.push(e); const h = decal(happyTex, 0.40, 0.40, side * 0.35, 0.10, 0.017); h.visible = false; face.add(h); happyEyes.push(h); }
  const blush = blushTexture(); for (const side of [-1, 1]) face.add(decal(blush, 0.26, 0.17, side * 0.52, -0.17, 0.01));
  const mouths = {}; for (const k of ['smile', 'open', 'sad', 'oh']) { const m = decal(mouthTexture(k), 0.30, 0.30, 0, -0.20, 0.014); m.visible = k === 'smile'; face.add(m); mouths[k] = m; }

  // arms: pivot at the shoulder; a short sleeve that widens into the body, a mitten hand with three fingers
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.52, -0.20, 0.03);
    const arm = limb(0.15, 0.115, 0.44, limbSkin); pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), limbSkin); hand.scale.set(1.0, 1.1, 0.78); hand.position.y = -0.55; pivot.add(hand);
    for (const f of [-1, 0, 1]) { const finger = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), limbSkin); finger.position.set(f * 0.085, -0.675 + Math.abs(f) * 0.035, 0); finger.scale.set(1, 1.35, 0.9); pivot.add(finger); }
    torso.add(pivot); arms.push(pivot);
  }
  // legs stay on the ground while the torso squashes
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.215, -0.50, 0.02);
    const leg = limb(0.165, 0.15, 0.33, limbSkin); pivot.add(leg);
    root.add(pivot); legs.push(pivot);
  }

  const fx = createFx(root, palette, effects);

  // ---- moves: hand-timed poses that snap from one to the next (wind-up, overshoot, squash, settle) ----
  const EASE = {
    lin: (u) => u,
    in: (u) => u * u * u,
    out: (u) => 1 - Math.pow(1 - u, 3),
    io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
    snap: (u) => 1 - Math.pow(1 - u, 5),
    back: (u) => { const c = 2.4; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
    spring: (u) => (u === 0 || u === 1 ? u : Math.pow(2, -9 * u) * Math.sin((u * 10 - 0.75) * (TAU / 3)) + 1),
    hold: (u) => (u < 1 ? 0 : 1),
  };
  const REST = { x: 0, y: 0, sx: 1, sy: 1, rz: 0, ry: 0, rx: 0, al: -0.30, ar: -0.30, alx: 0, arx: 0, legL: 0, legR: 0, spread: 0, eyes: 1, joyL: 0, joyR: 0, reach: 0, gap: 0.34 };
  // Each track: [time in seconds, value, ease used to arrive]. Anything not listed stays at rest.
  const K = (...keys) => keys;
  const MOVES = {
    greet: { len: 1.7, mouth: [[0.12, 'open'], [1.5, 'smile']], fx: [[0.20, 'flare', 0.5], [0.22, 'handSpark'], [0.46, 'wave', 1], [0.70, 'wave', -1], [0.94, 'wave', 1], [1.18, 'wave', -1], [0.52, 'twinkle']], tracks: {
      sy: K([0, 1], [0.10, 0.86, 'out'], [0.20, 1.12, 'snap'], [0.36, 1, 'spring'], [1.45, 1], [1.7, 1, 'io']),
      sx: K([0, 1], [0.10, 1.10, 'out'], [0.20, 0.93, 'snap'], [0.36, 1, 'spring']),
      rz: K([0, 0], [0.10, 0.06, 'out'], [0.22, -0.16, 'back'], [1.40, -0.16], [1.62, 0, 'back']),
      ar: K([0, -0.30], [0.10, -0.75, 'out'], [0.22, 1.05, 'back'], [0.34, 0.62, 'io'], [0.46, 1.08, 'io'], [0.58, 0.62, 'io'], [0.70, 1.08, 'io'], [0.82, 0.62, 'io'], [0.94, 1.08, 'io'], [1.06, 0.66, 'io'], [1.18, 1.05, 'io'], [1.40, 1.0], [1.60, -0.30, 'back']),
      arx: K([0, 0], [0.22, 0.38, 'snap'], [1.40, 0.38], [1.6, 0, 'io']),
      al: K([0, -0.30], [0.22, -0.62, 'back'], [1.40, -0.62], [1.6, -0.30, 'back']),
      y: K([0, 0], [0.10, -0.06, 'out'], [0.22, 0.10, 'snap'], [0.36, 0, 'in'], [0.40, 0, 'hold']),
      joyL: K([0, 0], [0.5, 0], [0.52, 1, 'hold'], [1.3, 1], [1.32, 0, 'hold']), joyR: K([0, 0], [0.5, 0], [0.52, 1, 'hold'], [1.3, 1], [1.32, 0, 'hold']),
      eyes: K([0, 1], [0.12, 0.8, 'out'], [0.22, 1.14, 'back'], [0.5, 1.0, 'io']),
    } },
    jump: { len: 1.25, mouth: [[0.16, 'open'], [0.95, 'smile']], fx: [[0.17, 'dust', 0.8], [0.18, 'ring', 0.7], [0.20, 'speed'], [0.22, 'flare', 0.9], [0.745, 'stop', 0.06], [0.75, 'flash', 1], [0.75, 'dust', 1.25], [0.75, 'ring', 1.15], [0.75, 'kick', 1], [0.76, 'burstLow']], tracks: {
      sy: K([0, 1], [0.16, 0.72, 'out'], [0.24, 1.26, 'snap'], [0.50, 1.04, 'out'], [0.70, 1.14, 'in'], [0.76, 0.70, 'snap'], [1.10, 1, 'spring']),
      sx: K([0, 1], [0.16, 1.20, 'out'], [0.24, 0.84, 'snap'], [0.50, 0.98, 'out'], [0.70, 0.90, 'in'], [0.76, 1.22, 'snap'], [1.10, 1, 'spring']),
      y: K([0, 0], [0.16, -0.12, 'out'], [0.47, 0.82, 'out'], [0.74, 0, 'in'], [0.80, -0.08, 'out'], [0.98, 0, 'back']),
      ry: K([0, 0], [0.20, 0], [0.68, TAU, 'io'], [0.70, 0, 'hold']),
      al: K([0, -0.30], [0.16, -1.0, 'out'], [0.26, 1.25, 'back'], [0.66, 1.1], [0.78, -0.55, 'snap'], [1.05, -0.30, 'back']),
      ar: K([0, -0.30], [0.16, -1.0, 'out'], [0.26, 1.25, 'back'], [0.66, 1.1], [0.78, -0.55, 'snap'], [1.05, -0.30, 'back']),
      legL: K([0, 0], [0.24, 0], [0.40, 0.9, 'out'], [0.66, 0.2, 'io'], [0.74, 0, 'in']), legR: K([0, 0], [0.24, 0], [0.40, 0.9, 'out'], [0.66, 0.2, 'io'], [0.74, 0, 'in']),
      spread: K([0, 0], [0.26, 0.5, 'snap'], [0.66, 0.35], [0.76, 0.7, 'snap'], [1.05, 0, 'back']),
      eyes: K([0, 1], [0.16, 0.7, 'out'], [0.26, 1.2, 'back'], [0.74, 1.1], [0.78, 0.6, 'snap'], [1.0, 1, 'back']),
    } },
    cheer: { len: 1.9, mouth: [[0.1, 'open'], [1.75, 'smile']], fx: [[0.12, 'dust', 0.5], [0.16, 'fountain', 0.7], [0.43, 'dust', 0.6], [0.52, 'fountain', 0.8], [0.83, 'dust', 0.7], [0.99, 'stop', 0.07], [1.0, 'flash', 1], [1.0, 'flare', 1.2], [1.0, 'fountain', 1.25], [1.0, 'burstHigh'], [1.0, 'ring', 1.0], [1.0, 'kick', 0.8], [1.25, 'fountain', 0.8], [1.74, 'dust', 0.6]], tracks: {
      y: K([0, 0], [0.10, -0.08, 'out'], [0.26, 0.42, 'out'], [0.42, 0, 'in'], [0.48, -0.06, 'out'], [0.64, 0.50, 'out'], [0.82, 0, 'in'], [0.88, -0.07, 'out'], [1.0, 0.12, 'snap'], [1.55, 0.12], [1.72, 0, 'in'], [1.78, 0, 'hold']),
      sy: K([0, 1], [0.10, 0.80, 'out'], [0.18, 1.18, 'snap'], [0.42, 1.06, 'io'], [0.47, 0.80, 'snap'], [0.56, 1.18, 'snap'], [0.82, 1.06, 'io'], [0.87, 0.78, 'snap'], [1.0, 1.14, 'back'], [1.55, 1.10], [1.74, 0.86, 'in'], [1.9, 1, 'spring']),
      sx: K([0, 1], [0.10, 1.14, 'out'], [0.18, 0.90, 'snap'], [0.42, 0.97, 'io'], [0.47, 1.14, 'snap'], [0.56, 0.90, 'snap'], [0.82, 0.97, 'io'], [0.87, 1.16, 'snap'], [1.0, 0.92, 'back'], [1.55, 0.94], [1.74, 1.10, 'in'], [1.9, 1, 'spring']),
      al: K([0, -0.30], [0.10, -0.9, 'out'], [0.20, 1.2, 'back'], [0.44, 0.2, 'io'], [0.58, 1.2, 'back'], [0.84, 0.1, 'io'], [1.0, 1.28, 'back'], [1.55, 1.25], [1.75, -0.30, 'back']),
      ar: K([0, -0.30], [0.10, -0.9, 'out'], [0.20, 0.3, 'back'], [0.44, 1.2, 'back'], [0.58, 0.2, 'io'], [0.84, 1.2, 'back'], [1.0, 1.28, 'back'], [1.55, 1.25], [1.75, -0.30, 'back']),
      rz: K([0, 0], [0.20, 0.10, 'back'], [0.58, -0.10, 'back'], [1.0, 0, 'back']),
      spread: K([0, 0], [0.26, 0.5, 'snap'], [0.42, 0, 'in'], [0.64, 0.5, 'snap'], [0.82, 0, 'in'], [1.0, 0.75, 'back'], [1.55, 0.75], [1.74, 0, 'io']),
      legL: K([0, 0], [0.26, 0.5, 'out'], [0.42, 0, 'in'], [0.64, 0.5, 'out'], [0.82, 0, 'in']), legR: K([0, 0], [0.26, 0.5, 'out'], [0.42, 0, 'in'], [0.64, 0.5, 'out'], [0.82, 0, 'in']),
      joyL: K([0, 0], [0.98, 0], [1.0, 1, 'hold'], [1.6, 1], [1.62, 0, 'hold']), joyR: K([0, 0], [0.98, 0], [1.0, 1, 'hold'], [1.6, 1], [1.62, 0, 'hold']),
      eyes: K([0, 1], [0.10, 0.8, 'out'], [0.2, 1.15, 'back'], [1.7, 1, 'io']),
    } },
    dance: { len: 3.0, mouth: [[0.1, 'open'], [2.85, 'smile']], fx: [[0.18, 'dustAt', -0.3], [0.18, 'flare', 0.35], [0.60, 'dustAt', 0.3], [0.60, 'flare', 0.35], [1.02, 'dustAt', -0.3], [1.02, 'flare', 0.35], [1.44, 'dustAt', 0.3], [1.44, 'flare', 0.35], [1.72, 'dust', 0.8], [1.74, 'speed'], [1.8, 'flare', 1.0], [2.32, 'stop', 0.06], [2.33, 'flash', 1], [2.33, 'dust', 1.2], [2.33, 'ring', 1.1], [2.33, 'kick', 1], [2.52, 'twinkle'], [2.52, 'burstHand'], [2.52, 'flare', 0.8]], tracks: {
      x: K([0, 0], [0.18, -0.30, 'back'], [0.42, -0.30], [0.60, 0.30, 'back'], [0.84, 0.30], [1.02, -0.30, 'back'], [1.26, -0.30], [1.44, 0.30, 'back'], [1.62, 0.30], [1.8, 0, 'io'], [2.3, 0], [2.48, 0, 'io']),
      rz: K([0, 0], [0.18, 0.24, 'back'], [0.42, 0.24], [0.60, -0.24, 'back'], [0.84, -0.24], [1.02, 0.24, 'back'], [1.26, 0.24], [1.44, -0.24, 'back'], [1.62, -0.24], [1.8, 0, 'back'], [2.42, 0], [2.52, -0.14, 'back'], [2.8, -0.14], [3.0, 0, 'back']),
      y: K([0, 0], [0.09, 0.14, 'out'], [0.18, 0, 'in'], [0.51, 0.14, 'out'], [0.60, 0, 'in'], [0.93, 0.14, 'out'], [1.02, 0, 'in'], [1.35, 0.14, 'out'], [1.44, 0, 'in'], [1.70, -0.10, 'out'], [1.95, 0.55, 'out'], [2.30, 0, 'in'], [2.36, -0.06, 'out'], [2.5, 0, 'back']),
      sy: K([0, 1], [0.18, 0.90, 'snap'], [0.30, 1.04, 'back'], [0.60, 0.90, 'snap'], [0.72, 1.04, 'back'], [1.02, 0.90, 'snap'], [1.14, 1.04, 'back'], [1.44, 0.90, 'snap'], [1.56, 1.04, 'back'], [1.70, 0.76, 'out'], [1.80, 1.22, 'snap'], [2.26, 1.1, 'io'], [2.34, 0.74, 'snap'], [2.6, 1, 'spring']),
      sx: K([0, 1], [0.18, 1.08, 'snap'], [0.30, 0.98, 'back'], [0.60, 1.08, 'snap'], [0.72, 0.98, 'back'], [1.02, 1.08, 'snap'], [1.14, 0.98, 'back'], [1.44, 1.08, 'snap'], [1.56, 0.98, 'back'], [1.70, 1.18, 'out'], [1.80, 0.86, 'snap'], [2.26, 0.94, 'io'], [2.34, 1.2, 'snap'], [2.6, 1, 'spring']),
      ry: K([0, 0], [1.78, 0], [2.30, TAU * 2, 'io'], [2.32, 0, 'hold']),
      al: K([0, -0.30], [0.18, 1.15, 'back'], [0.60, -0.85, 'back'], [1.02, 1.15, 'back'], [1.44, -0.85, 'back'], [1.80, 1.2, 'back'], [2.30, 1.2], [2.52, -0.7, 'back'], [2.8, -0.7], [3.0, -0.30, 'back']),
      ar: K([0, -0.30], [0.18, -0.85, 'back'], [0.60, 1.15, 'back'], [1.02, -0.85, 'back'], [1.44, 1.15, 'back'], [1.80, 1.2, 'back'], [2.30, 1.2], [2.52, 1.05, 'back'], [2.8, 1.05], [3.0, -0.30, 'back']),
      arx: K([0, 0], [2.52, 0.45, 'back'], [2.8, 0.45], [3.0, 0, 'io']),
      legL: K([0, 0], [0.09, 0.45, 'out'], [0.18, 0, 'in'], [0.93, 0.45, 'out'], [1.02, 0, 'in'], [1.95, 0.8, 'out'], [2.30, 0, 'in']),
      legR: K([0, 0], [0.51, 0.45, 'out'], [0.60, 0, 'in'], [1.35, 0.45, 'out'], [1.44, 0, 'in'], [1.95, 0.8, 'out'], [2.30, 0, 'in']),
      joyL: K([0, 0], [2.50, 0], [2.52, 1, 'hold'], [2.85, 1], [2.87, 0, 'hold']),
      eyes: K([0, 1], [0.18, 1.12, 'back'], [2.3, 1.12], [2.5, 1, 'io']),
    } },
    clap: { len: 1.5, mouth: [[0.1, 'open'], [1.35, 'smile']], fx: [[0.20, 'clap'], [0.38, 'clap'], [0.56, 'clap'], [0.74, 'clap'], [0.92, 'clap'], [1.10, 'clap']], tracks: {
      // reach: how far the hands have come round to the front; gap: half the distance between them
      reach: K([0, 0], [0.13, 1, 'snap'], [1.14, 1], [1.34, 0, 'back']),
      gap: K([0, 0.34], [0.13, 0.36, 'out'], [0.20, 0.07, 'in'], [0.30, 0.32, 'out'], [0.38, 0.07, 'in'], [0.48, 0.32, 'out'], [0.56, 0.07, 'in'], [0.66, 0.32, 'out'], [0.74, 0.07, 'in'], [0.84, 0.32, 'out'], [0.92, 0.07, 'in'], [1.02, 0.32, 'out'], [1.10, 0.07, 'in'], [1.2, 0.34, 'out']),
      y: K([0, 0], [0.20, 0.07, 'snap'], [0.29, 0, 'in'], [0.38, 0.07, 'snap'], [0.47, 0, 'in'], [0.56, 0.07, 'snap'], [0.65, 0, 'in'], [0.74, 0.07, 'snap'], [0.83, 0, 'in'], [0.92, 0.07, 'snap'], [1.01, 0, 'in'], [1.10, 0.07, 'snap'], [1.2, 0, 'in']),
      sy: K([0, 1], [0.12, 0.92, 'out'], [0.20, 1.07, 'snap'], [0.29, 0.95, 'in'], [0.38, 1.07, 'snap'], [0.47, 0.95, 'in'], [0.56, 1.07, 'snap'], [0.65, 0.95, 'in'], [0.74, 1.07, 'snap'], [0.83, 0.95, 'in'], [0.92, 1.07, 'snap'], [1.01, 0.95, 'in'], [1.10, 1.07, 'snap'], [1.4, 1, 'spring']),
      rz: K([0, 0], [0.20, 0.07, 'snap'], [0.38, -0.07, 'snap'], [0.56, 0.07, 'snap'], [0.74, -0.07, 'snap'], [0.92, 0.07, 'snap'], [1.10, -0.07, 'snap'], [1.3, 0, 'back']),
      joyL: K([0, 0], [0.18, 0], [0.2, 1, 'hold'], [1.15, 1], [1.17, 0, 'hold']), joyR: K([0, 0], [0.18, 0], [0.2, 1, 'hold'], [1.15, 1], [1.17, 0, 'hold']),
    } },
    // for a tired or cold Blaze: a deep breath in, a long sigh out, and a wisp of smoke
    sigh: { len: 1.6, mouth: [[0.05, 'oh'], [1.25, 'sad']], fx: [[0.62, 'smoke'], [0.72, 'smoke'], [0.9, 'smoke']], tracks: {
      sy: K([0, 1], [0.52, 1.10, 'io'], [0.66, 0.90, 'snap'], [1.5, 1, 'spring']),
      sx: K([0, 1], [0.52, 0.95, 'io'], [0.66, 1.07, 'snap'], [1.5, 1, 'spring']),
      y: K([0, 0], [0.52, 0.05, 'io'], [0.70, -0.04, 'snap'], [1.2, 0, 'io']),
      rx: K([0, 0], [0.52, -0.10, 'io'], [0.70, 0.08, 'snap'], [1.4, 0, 'io']),
      al: K([0, -0.30], [0.52, 0.05, 'io'], [0.70, -0.45, 'snap'], [1.4, -0.30, 'io']), ar: K([0, -0.30], [0.52, 0.05, 'io'], [0.70, -0.45, 'snap'], [1.4, -0.30, 'io']),
      eyes: K([0, 1], [0.5, 1.08, 'io'], [0.68, 0.8, 'snap'], [1.4, 1, 'io']),
    } },
    laugh: { len: 1.7, mouth: [[0.08, 'open'], [1.5, 'smile']], fx: [[0.24, 'flare', 0.5], [0.30, 'ha', -1], [0.48, 'ha', 1], [0.66, 'ha', -1], [0.84, 'ha', 1], [1.02, 'ha', -1]], tracks: {
      rx: K([0, 0], [0.12, 0.10, 'out'], [0.24, -0.24, 'back'], [1.25, -0.20], [1.5, 0, 'back']),
      y: K([0, 0], [0.24, 0.05, 'snap'], [0.30, -0.03, 'io'], [0.36, 0.05, 'io'], [0.42, -0.03, 'io'], [0.48, 0.05, 'io'], [0.54, -0.03, 'io'], [0.60, 0.05, 'io'], [0.66, -0.03, 'io'], [0.72, 0.05, 'io'], [0.78, -0.03, 'io'], [0.84, 0.05, 'io'], [0.90, -0.03, 'io'], [0.96, 0.04, 'io'], [1.02, -0.02, 'io'], [1.08, 0.03, 'io'], [1.14, -0.02, 'io'], [1.25, 0, 'io']),
      sy: K([0, 1], [0.12, 0.90, 'out'], [0.24, 1.08, 'back'], [0.30, 0.97, 'io'], [0.36, 1.05, 'io'], [0.42, 0.97, 'io'], [0.48, 1.05, 'io'], [0.54, 0.97, 'io'], [0.60, 1.05, 'io'], [0.66, 0.97, 'io'], [0.72, 1.05, 'io'], [0.78, 0.97, 'io'], [0.84, 1.05, 'io'], [0.90, 0.97, 'io'], [0.96, 1.04, 'io'], [1.25, 1.02, 'io'], [1.45, 0.92, 'in'], [1.7, 1, 'spring']),
      al: K([0, -0.30], [0.24, -0.55, 'back'], [1.25, -0.55], [1.5, -0.30, 'back']), ar: K([0, -0.30], [0.24, -0.55, 'back'], [1.25, -0.55], [1.5, -0.30, 'back']),
      alx: K([0, 0], [0.24, 0.85, 'back'], [1.25, 0.85], [1.5, 0, 'io']), arx: K([0, 0], [0.24, 0.85, 'back'], [1.25, 0.85], [1.5, 0, 'io']),
      joyL: K([0, 0], [0.2, 0], [0.22, 1, 'hold'], [1.3, 1], [1.32, 0, 'hold']), joyR: K([0, 0], [0.2, 0], [0.22, 1, 'hold'], [1.3, 1], [1.32, 0, 'hold']),
    } },
  };
  function sample(track, t) {
    if (t <= track[0][0]) return track[0][1];
    for (let i = 1; i < track.length; i += 1) {
      const [t1, v1, ease] = track[i]; const [t0, v0] = track[i - 1];
      if (t <= t1) { const u = t1 === t0 ? 1 : (t - t0) / (t1 - t0); return v0 + (v1 - v0) * (EASE[ease || 'lin'](u)); }
    }
    return track[track.length - 1][1];
  }
  let mood = 'happy'; let move = null; let moveStart = 0; let now = 0; let nextBlink = 2.2; let blink = 0;
  let fired = 0; let freeze = 0; let flash = 0; let kick = 0; let nextSmoke = 0; let twinkle = 0;
  const hand = new THREE.Vector3();
  const handAt = (i) => { arms[i].updateWorldMatrix(true, false); return hand.set(0, -0.6, 0).applyMatrix4(arms[i].matrixWorld).applyMatrix4(rootInverse.copy(root.matrixWorld).invert()); };
  const rootInverse = new THREE.Matrix4();
  function fire(kind, v) {
    const x = pose.x;
    if (kind === 'dust') fx.dust(x, v); else if (kind === 'dustAt') fx.dust(v, 0.55);
    else if (kind === 'ring') fx.ring(x, v); else if (kind === 'speed') fx.speedLines(x);
    else if (kind === 'flare') fx.flare(v); else if (kind === 'fountain') fx.fountain(x, v);
    else if (kind === 'flash') { flash = v; onBeat?.('impact'); } else if (kind === 'kick') kick = v; else if (kind === 'stop') freeze = v;
    else if (kind === 'burstLow') fx.burst(x, -0.8, 0.5, 12, 0.8, 0.5); else if (kind === 'burstHigh') fx.burst(x, 0.7, 0.6, 22, 1.25, 0.4);
    else if (kind === 'twinkle') twinkle = 1;
    else if (kind === 'smoke') fx.smoke(x);
    else if (kind === 'handSpark' || kind === 'burstHand') { const h = handAt(1); fx.burst(h.x, h.y, h.z + 0.1, kind === 'burstHand' ? 12 : 7, 0.6, 0.2); }
    else if (kind === 'wave') { const h = handAt(1); fx.swish(h.x + v * 0.22, h.y + 0.12, h.z + 0.1, v > 0 ? -0.5 : 0.5, 0.46, v); }
    else if (kind === 'clap') { const a = handAt(0).clone(); const b = handAt(1); const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, cz = Math.max(a.z, b.z) + 0.1; fx.burst(cx, cy, cz, 9, 0.55, 0.1); fx.ring(cx, 0.22, cy); flash = Math.max(flash, 0.25); onBeat?.('clap'); }
    else if (kind === 'ha') { fx.swish(x + v * 0.95, 0.95, 0.3, v > 0 ? -0.9 : 0.9, 0.4, v); fx.swish(x + v * 1.12, 0.62, 0.3, v > 0 ? -1.2 : 1.2, 0.3, v); }
  }
  const DURATION = Object.fromEntries(Object.entries(MOVES).map(([k, v]) => [k, v.len]));
  const pose = { ...REST, mouth: 'smile', squint: 0, wobble: 1 };
  const down = new THREE.Vector3(0, -1, 0); const aim = new THREE.Vector3(); const reachQ = new THREE.Quaternion();
  // an arm points `lift` radians above straight out to the side, swung `fwd` radians towards the front
  const aimArm = (pivot, side, lift, fwd) => { aim.set(side * Math.cos(lift) * Math.cos(fwd), Math.sin(lift), Math.cos(lift) * Math.sin(fwd)).normalize(); pivot.quaternion.setFromUnitVectors(down, aim); };
  function rest(t) {
    const sad = mood === 'weak' || mood === 'sleepy';
    const b = Math.sin(t * 2.4);
    Object.assign(pose, REST);
    pose.y = b * 0.022 + (sad ? -0.05 : 0); pose.sy = 1 + b * 0.018 - (sad ? 0.07 : 0); pose.sx = 1 - b * 0.012 + (sad ? 0.04 : 0);
    pose.rz = Math.sin(t * 1.0) * (sad ? 0.015 : 0.03); pose.rx = sad ? 0.13 : 0;
    const a = sad ? -1.05 : -0.30 + Math.sin(t * 2.4 + 0.6) * 0.07;
    pose.al = a; pose.ar = a;
    pose.mouth = sad ? 'sad' : mood === 'cheer' ? 'open' : 'smile'; pose.squint = mood === 'sleepy' ? 0.55 : sad ? 0.28 : 0; pose.wobble = sad ? 0.45 : 1;
    if (mood === 'cheer') { const c = Math.abs(Math.sin(t * 4.2)); pose.y += c * 0.10; pose.al = pose.ar = 0.95 + Math.sin(t * 8.4) * 0.12; }
  }
  function applyMove(name, tt) {
    const m = MOVES[name];
    // a move starts from and returns to the resting pose, so add what it changes on top of the breathing
    for (const k of Object.keys(m.tracks)) pose[k] += sample(m.tracks[k], tt) - REST[k];
    for (const [at, kind] of m.mouth) if (tt >= at) pose.mouth = kind;
  }
  const bend = new THREE.Vector2(); const bendV = new THREE.Vector2(); let lastX = 0, lastRz = 0, lastRx = 0, lastRy = 0, lastRyPrev = 0;
  function update(t, dt = 0.016) {
    now = t; rest(t);
    // a held beat on an impact: the move stops for an instant while the sparks keep flying
    if (freeze > 0) { freeze -= dt; moveStart += dt; }
    if (move) {
      const tt = t - moveStart; const m = MOVES[move];
      if (tt >= m.len) move = null;
      else { applyMove(move, tt); const list = m.fxSorted || (m.fxSorted = [...(m.fx || [])].sort((a, b) => a[0] - b[0])); while (fired < list.length && tt >= list[fired][0]) { fire(list[fired][1], list[fired][2]); fired += 1; } }
    }
    if (t > nextBlink) { blink = 1; nextBlink = t + 2.4 + Math.random() * 3.2; }
    blink = Math.max(0, blink - dt * 7.5);
    const lid = move ? 0 : Math.max(pose.squint, Math.sin(Math.min(1, blink) * Math.PI));
    torso.position.set(pose.x, pose.y + (pose.sy - 1) * 0.55, 0); torso.scale.set(pose.sx, pose.sy, pose.sx); torso.rotation.set(pose.rx, pose.ry, pose.rz);
    aimArm(arms[0], -1, pose.al, pose.alx); aimArm(arms[1], 1, pose.ar, pose.arx);
    for (const [i, side] of [[0, -1], [1, 1]]) {
      arms[i].scale.set(1, 1, 1);
      if (pose.reach > 0.001) {
        // bring the hand to a point in front of the belly; the short arm stretches to get there, as cartoon arms do
        const p = arms[i].position; aim.set(side * pose.gap - p.x, -0.45 - p.y, 0.90 - p.z); const len = aim.length(); aim.normalize();
        reachQ.setFromUnitVectors(down, aim); arms[i].quaternion.slerp(reachQ, pose.reach); arms[i].scale.y = lerp(1, len / 0.62, pose.reach);
      }
    }
    const lift = Math.max(0, pose.y) * 0.92;
    legs[0].position.set(pose.x - 0.215 - pose.spread * 0.16, -0.50 + pose.legL * 0.20 + lift, 0.02); legs[1].position.set(pose.x + 0.215 + pose.spread * 0.16, -0.50 + pose.legR * 0.20 + lift, 0.02);
    legs[0].rotation.set(0, 0, -pose.spread * 0.45 + pose.rz * 0.5); legs[1].rotation.set(0, 0, pose.spread * 0.45 + pose.rz * 0.5);
    legs[0].scale.y = 1 - pose.legL * 0.25; legs[1].scale.y = 1 - pose.legR * 0.25;
    // legs turn with a spin
    const cs = Math.cos(pose.ry), sn = Math.sin(pose.ry);
    for (const [i, side] of [[0, -1], [1, 1]]) { const lx = side * (0.215 + pose.spread * 0.16); legs[i].position.x = pose.x + lx * cs; legs[i].position.z = 0.02 - lx * sn; legs[i].rotation.y = pose.ry; }
    // follow-through: the flame top lags behind sideways moves, leans and spins, then springs back
    const vx = (pose.x - lastX) / dt, vrz = (pose.rz - lastRz) / dt, vrx = (pose.rx - lastRx) / dt; lastX = pose.x; lastRz = pose.rz; lastRx = pose.rx; lastRy = pose.ry;
    const targetX = THREE.MathUtils.clamp(-vx * 0.10 + vrz * 0.11, -0.55, 0.55), targetZ = THREE.MathUtils.clamp(-vrx * 0.11, -0.4, 0.4);
    bendV.x += ((targetX - bend.x) * 190 - bendV.x * 13) * dt; bendV.y += ((targetZ - bend.y) * 190 - bendV.y * 13) * dt;
    bend.x += bendV.x * dt; bend.y += bendV.y * dt;
    skin.uniforms.uBend.value.copy(bend);
    const wide = pose.eyes;
    eyes[0].visible = pose.joyL < 0.5; eyes[1].visible = pose.joyR < 0.5; happyEyes[0].visible = !eyes[0].visible; happyEyes[1].visible = !eyes[1].visible;
    for (const e of eyes) e.scale.set(wide, wide * (1 - lid * 0.88), 1);
    for (const k of Object.keys(mouths)) mouths[k].visible = k === pose.mouth;
    flash = Math.max(0, flash - dt * 7); kick = Math.max(0, kick - dt * 5); twinkle = Math.max(0, twinkle - dt * 2.2);
    const sadNow = mood === 'weak' || mood === 'sleepy';
    if (sadNow && !move && t > nextSmoke) { fx.smoke(pose.x); nextSmoke = t + 0.55 + Math.random() * 0.5; }
    const spin = (pose.ry - lastRyPrev) / dt; lastRyPrev = pose.ry; fx.spinTrail(pose.ry, Math.abs(spin) > 60 ? 0 : spin, pose.x, pose.y);
    fx.update(t, dt, sadNow ? 0.25 : 1);
    for (const m of mats) { m.uniforms.uTime.value = t; m.uniforms.uDim.value = mood === 'weak' ? 0.55 : 0; m.uniforms.uFlash.value = flash; }
    skin.uniforms.uWobble.value = pose.wobble;
  }
  return {
    object: root, update,
    play(name) { if (DURATION[name]) { move = name; moveStart = now; fired = 0; freeze = 0; } },
    /** 0..1, a short punch for the camera after a landing */
    get kick() { return kick; },
    setMood(next) { mood = next; },
    moves: Object.keys(DURATION),
    /** true while a move is playing */
    get busy() { return Boolean(move); },
    dispose() { fx.dispose(); root.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) { m.map?.dispose?.(); m.dispose(); } }); },
  };
}
