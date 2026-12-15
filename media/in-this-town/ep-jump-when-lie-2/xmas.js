// December dressing for the street set: snowy ground, snow on the roofs, string lights, falling snow
const _STREET_X = window.STREET;
window.STREET = function (t, o = {}) {
  let g = _STREET_X(t, o);
  g += `<rect x="0" y="${GROUND + 30}" width="1080" height="1920" fill="#eef4ff"/><line x1="0" y1="${GROUND + 30}" x2="1080" y2="${GROUND + 30}" stroke="${OUT}" stroke-width="3"/>`;
  for (let r = 0; r < 4; r++) for (let x = 30 + (r % 2) * 45; x < 1080; x += 90) g += STUD(x, GROUND + 80 + r * 60, '#dfe8f7', 12);
  for (const [x, w, h] of [[10, 200, 560], [230, 230, 640], [480, 200, 520], [700, 180, 600], [900, 200, 560]]) {
    const y = GROUND - 40 - h - 3 * 34, inset = 2 * w * 0.16;
    g += BLK(x - 14 + inset - 4, y - 16, x + w + 14 - inset + 4, y + 4, '#ffffff', 10);
  }
  g += LIGHTS(GROUND - 700, t);
  return g + SNOW(t, 36);
};
