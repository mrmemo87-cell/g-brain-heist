// BEFORE | AFTER thumbnail, flat style (drawn with the episode's own icon set)
window.drawThumb = function () {
  const BRUSH = (x, y, w, h, c, r) => `<g transform="translate(${x},${y}) rotate(${r})"><path d="M ${-w / 2} ${-h / 2 + 10} Q ${-w / 4} ${-h / 2 - 14} 0 ${-h / 2 + 4} Q ${w / 4} ${-h / 2 - 10} ${w / 2 - 10} ${-h / 2 + 6} L ${w / 2 + 14} ${-h / 6} L ${w / 2 - 6} ${h / 6} L ${w / 2 + 10} ${h / 2 - 8} Q ${w / 4} ${h / 2 + 12} 0 ${h / 2 - 2} Q ${-w / 4} ${h / 2 + 14} ${-w / 2 + 8} ${h / 2 - 4} L ${-w / 2 - 16} ${h / 5} L ${-w / 2 + 4} 0 Z" fill="${c}"/></g>`;
  const SCRIBBLE = (x, y) => { let d = `M ${x} ${y}`; for (let i = 0; i < 26; i++) { const a = i * 1.9, r = 40 + (i % 5) * 14; d += ` Q ${x + Math.cos(a) * r * 1.4} ${y + Math.sin(a) * r * 0.9} ${x + Math.cos(a + 1) * r} ${y + Math.sin(a + 1) * r * 0.7}`; } return `<path d="${d}" stroke="${OUT}" stroke-width="7" fill="none" stroke-linecap="round"/>`; };
  let g = `<rect width="1080" height="1920" fill="${CREAM}"/>`;
  // left half: BEFORE
  g += `<defs><clipPath id="L"><polygon points="0,0 600,0 470,1920 0,1920"/></clipPath><clipPath id="R"><polygon points="600,0 1080,0 1080,1920 470,1920"/></clipPath></defs>`;
  g += `<g clip-path="url(#L)"><rect width="1080" height="1920" fill="#efe2d0"/>`;
  g += `<g transform="translate(250,500) scale(1.6) translate(-250,-500)">` + SCRIBBLE(250, 500) + `</g>` + `<path d="M 420 470 l 34 -56 M 450 520 l 56 -34" stroke="${RED}" stroke-width="12" stroke-linecap="round"/>`;
  g += STUDENT(290, 1300, 1.65, 0, { mood: 'stress', hands: 1, sweat: 1 });
  for (let i = 0; i < 3; i++) g += `<rect x="${-30 + (i % 2) * 10}" y="${1500 - i * 70}" width="300" height="62" rx="8" fill="${['#3b6fd8', '#2fb36b', OR, '#e2343f', '#7a62d6'][i]}" stroke="${OUT}" stroke-width="8"/><rect x="${0 + (i % 2) * 10}" y="${1514 - i * 70}" width="240" height="10" fill="#fff" opacity=".6"/>`;
  g += `<rect x="0" y="1570" width="1080" height="360" fill="#d99a5b" stroke="${OUT}" stroke-width="8"/></g>`;
  // right half: AFTER
  g += `<g clip-path="url(#R)"><rect width="1080" height="1920" fill="${CREAM}"/>`;
  g += BULB(830, 520, 0.95, { on: 1 }) + [[-150, -150], [150, -150], [-190, 20], [190, 20]].map(([dx, dy]) => `<line x1="${830 + dx * 0.9}" y1="${520 + dy * 0.9}" x2="${830 + dx * 1.1}" y2="${520 + dy * 1.1}" stroke="${OR}" stroke-width="12" stroke-linecap="round"/>`).join('');
  g += STUDENT(800, 1300, 1.65, 0, { mood: 'happy', book: 1, look: [0.3, -0.2] });
  g += `<rect x="0" y="1570" width="1080" height="360" fill="#d99a5b" stroke="${OUT}" stroke-width="8"/>` + CAT(920, 1740, 0.9, 0, { sleepy: 1 }) + `</g>`;
  // divider
  g += `<line x1="600" y1="0" x2="470" y2="1920" stroke="#7a1420" stroke-width="10"/>`;
  // labels on brush strokes
  g += BRUSH(250, 250, 400, 170, '#7a1420', -4) + T(250, 285, 'BEFORE', 92, '#fff', { w: 900 });
  g += BRUSH(820, 250, 400, 170, '#e8457a', 3) + T(820, 285, 'AFTER', 92, '#fff', { w: 900 });
  document.getElementById('s').innerHTML = g;
};
