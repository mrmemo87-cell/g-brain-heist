/* ===== blocky restyle (In This Town look): every char() becomes a generic toy-block avatar; cats become block kitties ===== */
const BHX=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const BMX=(a,b,u)=>{const A=BHX(a),B=BHX(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*u).toString(16).padStart(2,'0')).join('')};
const BL_=c=>/^#[0-9a-f]{6}$/i.test(c)?BMX(c,'#ffffff',.35):c,BD_=c=>/^#[0-9a-f]{6}$/i.test(c)?BMX(c,'#000000',.25):c;
const BOUT='#2b2540';
function BK(x0,y0,x1,y1,c,d=12,sw=3){const dx=d*.8,dy=d*.7;
  return `<path d="M ${n(x0)} ${n(y0)} L ${n(x0+dx)} ${n(y0-dy)} L ${n(x1+dx)} ${n(y0-dy)} L ${n(x1)} ${n(y0)} Z" fill="${BL_(c)}" stroke="${BOUT}" stroke-width="${sw}" stroke-linejoin="round"/>`
  +`<path d="M ${n(x1)} ${n(y0)} L ${n(x1+dx)} ${n(y0-dy)} L ${n(x1+dx)} ${n(y1-dy)} L ${n(x1)} ${n(y1)} Z" fill="${BD_(c)}" stroke="${BOUT}" stroke-width="${sw}" stroke-linejoin="round"/>`
  +`<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1-x0)}" height="${n(y1-y0)}" fill="${c}" stroke="${BOUT}" stroke-width="${sw}"/>`}
// identity: hair, skin, pants per shirt colour (stable across the video)
const BSKIN=['#f6c9a0','#c98d62','#e8b48a','#8d5a3b','#f2d0b5'],BHAIRC=['#5a3a22','#2b2540','#e0a33a','#2f2a24','#a0522d','#c46a2a'],BHAIRM=['short','spiky','curly','short','bald','spiky'],BHAIRW=['long','bun','long','curly'];
const BPANTS=['#3d4a7a','#3b3350','#5a6b8a','#2f4f7a'];
function BID(o){const key=(o.sw||'')+(o.sc||'');let h=0;for(const ch of key)h=(h*31+ch.charCodeAt(0))>>>0;
  if(o.sw==='#f3efe6'&&o.sc==='#e0a83a')return {shirt:'#ff8c69',hair:'bowl',hairC:'#4a2f1c',skin:'#f6c9a0',pants:'#3d4a7a',collar:'#ffd166'}; // YOU
  if(o.sw==='#5b8bd9')return {shirt:'#5b8bd9',hair:'long',hairC:'#7a4a2a',skin:'#e8b48a',pants:'#3b3350',collar:'#f3efe6',dress:1}; // partner
  const fem=o.bun||o.bow||o.hg==='hg2'||o.hg==='hg3';
  return {shirt:o.sw||'#4aa3df',hair:fem?BHAIRW[h%4]:BHAIRM[h%6],hairC:BHAIRC[(h>>>3)%6],skin:BSKIN[(h>>>6)%5],pants:BPANTS[(h>>>9)%4],collar:o.sc,dress:fem&&(h>>>12)%2,bow:o.bow}}
function BHAIR(id,back,f){const c=id.hairC,h=id.hair,X=f*10;
  if(back==='back')return h==='long'?BK(-98,-440,-72,-262,c,10)+BK(72,-440,98,-262,c,10):'';
  if(h==='bald')return BK(-84,-392,-74,-362,c,6)+BK(74,-392,84,-362,c,6);
  let g=BK(-80+X,-470,80+X,-436,c,14);
  if(h==='spiky')g+=[-60,-26,8,42].map(x=>BK(x+X,-492,x+X+22,-470,c,8)).join('');
  if(h==='bun')g+=BK(-24+X,-506,24+X,-474,c,10);
  if(h==='curly')g+=[-74,-38,-2,34].map(x=>BK(x+X,-484,x+X+30,-468,c,8)).join('');
  if(h==='bowl')g+=BK(-80+X,-438,-36+X,-416,c,0)+BK(-14+X,-438,22+X,-408,c,0)+BK(42+X,-438,80+X,-422,c,0);
  if(h==='long')g+=BK(-80+X,-438,-54+X,-414,c,0)+BK(54+X,-438,80+X,-414,c,0);
  if(id.bow)g+=`<g transform="translate(${60+X},-470)"><polygon points="0,0 -26,-18 -26,18" fill="#ff6b5e" stroke="${BOUT}" stroke-width="3"/><polygon points="0,0 26,-18 26,18" fill="#ff6b5e" stroke="${BOUT}" stroke-width="3"/><rect x="-7" y="-7" width="14" height="14" fill="#ff6b5e" stroke="${BOUT}" stroke-width="3"/></g>`;
  return g}
function BFACE(o,id){const f=o.face||0,fx=f*26,op=cl(o.open==null?1:o.open,.05,1.15),lk=o.look||[0,0],m=cl(o.mouth||0),sm=o.smile==null?.6:o.smile,br=o.brow||0;let g='';const ey=-378;
  for(const i of [-1,1]){const ex=fx+i*30;
    if(op<.3)g+=`<rect x="${n(ex-11)}" y="${ey-2}" width="22" height="6" fill="${BOUT}"/>`;
    else if(op>1.02)g+=`<rect x="${n(ex-15)}" y="${ey-15}" width="30" height="30" fill="#fff" stroke="${BOUT}" stroke-width="3"/><rect x="${n(ex+lk[0]*6-7)}" y="${n(ey+lk[1]*6-7)}" width="14" height="14" fill="${BOUT}"/>`;
    else g+=`<rect x="${n(ex+lk[0]*6-8)}" y="${n(ey+lk[1]*6-12*op)}" width="16" height="${n(24*op)}" rx="2" fill="${BOUT}"/>`+(op>.6?`<rect x="${n(ex+lk[0]*6-2)}" y="${n(ey+lk[1]*6-8)}" width="6" height="6" fill="#fff"/>`:'');
    if(Math.abs(br)>.25)g+=`<rect x="${n(ex-15)}" y="${n(ey-34-Math.abs(br)*4)}" width="30" height="7" fill="${BOUT}" transform="rotate(${n(i*br*-14)},${n(ex)},${n(ey-30)})"/>`;
    g+=`<rect x="${n(fx+i*54-12)}" y="-350" width="24" height="12" fill="#ff8fa3" opacity=".55"/>`}
  const my=-322;
  if(m>.1)g+=`<rect x="${n(fx-12-7*m)}" y="${n(my-8)}" width="${n(24+14*m)}" height="${n(8+28*m)}" rx="3" fill="#7a2f3b" stroke="${BOUT}" stroke-width="3"/>`;
  else if(sm>.95)g+=`<path d="M ${n(fx-30)} ${my-8} L ${n(fx+30)} ${my-8} L ${n(fx+30)} ${my} L ${n(fx+16)} ${my+14} L ${n(fx-16)} ${my+14} L ${n(fx-30)} ${my} Z" fill="#fff" stroke="${BOUT}" stroke-width="3.5" stroke-linejoin="round"/>`;
  else if(sm>.25)g+=`<path d="M ${n(fx-22)} ${my-5} L ${n(fx-22)} ${my+5} L ${n(fx+22)} ${my+5} L ${n(fx+22)} ${my-5}" stroke="${BOUT}" stroke-width="5" fill="none"/>`;
  else if(sm<-.25)g+=`<path d="M ${n(fx-22)} ${my+8} L ${n(fx-22)} ${my-2} L ${n(fx+22)} ${my-2} L ${n(fx+22)} ${my+8}" stroke="${BOUT}" stroke-width="5" fill="none"/>`;
  else g+=`<line x1="${n(fx-18)}" y1="${my+2}" x2="${n(fx+18)}" y2="${my+2}" stroke="${BOUT}" stroke-width="5"/>`;
  return g}
function char(q){
  const o=Object.assign({x:0,y:FLOOR,s:1,face:1,aL:8,aR:8,mouth:0,smile:.6,open:1,look:[0,0],brow:0,tilt:0,head:0,bob:0,sqy:1,walk:null,rot:0,back:0},q);
  const id=BID(o),f=cl(o.face,-1,1)*.6,lp=o.walk==null?0:Math.sin(o.walk)*18;
  let g=`<g transform="translate(${n(o.x)},${n(o.y+o.bob)}) translate(0,${n(-230*o.s)}) rotate(${n(o.rot)}) translate(0,${n(230*o.s)}) scale(${o.s},${n(o.s*o.sqy)}) rotate(${n(o.tilt)})">`;
  g+=`<ellipse cx="0" cy="4" rx="90" ry="14" fill="#000" opacity="${o.rot||o.bob<-60?0:.14}"/>`;
  for(const i of [-1,1]){const lx=i<0?-50:6,a=i*lp;g+=`<g transform="rotate(${n(a)},${lx+22},-100)">`+BK(lx,-104,lx+44,-20,id.pants,10)+BK(lx,-20,lx+44,0,'#3b3350',10)+`</g>`}
  const ARM=(side,a)=>{const px=side*64,py=-228;return `<g transform="rotate(${n(-side*a)},${px},${py})">`+BK(px-17,py-10,px+17,py+98,id.shirt,10)+BK(px-17,py+98,px+17,py+130,id.skin,10)+`</g>`};
  g+=ARM(-1,o.aL);
  g+=BK(-64,-266,64,-96,id.shirt,16);
  if(id.dress)g+=BK(-70,-150,70,-92,id.shirt,12);
  if(id.collar)g+=BK(-50,-270,50,-250,id.collar,8);
  g+=ARM(1,o.aR);
  g+=`<g transform="rotate(${n(o.head)},0,-280)">`;
  g+=(o.back?'':BHAIR(id,'back',f))+BK(-80,-446,80,-282,id.skin,18);
  if(o.back)g+=BK(-80,-446,80,-300,id.hair==='bald'?id.skin:id.hairC,18)+BHAIR(id,0,0);
  else g+=BFACE(o,id)+BHAIR(id,0,f);
  g+=`</g></g>`;
  return g}
// sunglasses drawn as a block visor at eye level
function SHADES(x,y,s){const hy=y-378*s;return `<rect x="${n(x-62*s)}" y="${n(hy-20*s)}" width="${n(124*s)}" height="${n(36*s)}" fill="#05040f"/><rect x="${n(x-50*s)}" y="${n(hy-12*s)}" width="${n(22*s)}" height="${n(6*s)}" fill="#fff" opacity=".6"/>`}
function CAT(x, y, s, t, o = {}) {
  const P = CATC[o.c || 'orange'], C = P[0], D2 = P[1], BL = P[2];
  let g = `<g transform="translate(${n(x)},${n(y)}) scale(${s})">`;
  if (o.sleep) {
    g += BK(-120, -70, 110, 0, C, 16) + BK(40, -130, 140, -40, C, 16) + BK(46, -152, 72, -130, C, 8) + BK(108, -152, 134, -130, C, 8);
    g += `<rect x="62" y="-96" width="22" height="5" fill="${OUT}"/><rect x="98" y="-96" width="22" height="5" fill="${OUT}"/>` + [0, 1, 2].map((i) => { const u = ((t * 0.4 + i / 3) % 1); return T(160 + u * 50, -160 - u * 90, 'z', 30 + i * 6, '#fff', { op: n(1 - u), flat: 1 }); }).join('');
    return g + `</g>`;
  }
  // tail: stacked blocks that sway
  const sw = Math.sin(t * 2.2 + x) * 16;
  for (let k = 0; k < 4; k++) { const tx = 52 + k * 8 + sw * (k / 3), ty = -40 - k * 26; g += BK(tx, ty - 24, tx + 22, ty, k === 3 ? D2 : C, 8); }
  g += BK(-62, -130, 62, 0, C, 16);
  g += `<rect x="-36" y="-30" width="72" height="18" fill="${D2}" opacity=".6"/><rect x="-36" y="-70" width="72" height="12" fill="${D2}" opacity=".5"/>`;
  if (!o.back) g += `<rect x="-26" y="-110" width="52" height="70" fill="${BL}"/>` + BK(-54, -16, -10, 0, BL, 6) + BK(10, -16, 54, 0, BL, 6);
  const hy = -150 + (o.lick ? Math.sin(t * 6) * 4 : 0);
  g += `<g transform="translate(0,${n(hy)})">`;
  g += BK(-60, -100, -26, -62, C, 8) + BK(26, -100, 60, -62, C, 8);
  if (!o.back) g += `<rect x="-50" y="-90" width="16" height="22" fill="#ff8fab"/><rect x="34" y="-90" width="16" height="22" fill="#ff8fab"/>`;
  g += BK(-68, -64, 68, 40, C, 16);
  if (!o.back) {
    const lk = o.look || [0, 0], op = blink(t, x * 0.01 + 0.7) * (o.meh ? 0.5 : 1);
    for (const i of [-1, 1]) { g += `<rect x="${i * 26 - 13}" y="${n(-20 - 14 * op)}" width="26" height="${n(28 * op)}" fill="#c8f06a" stroke="${OUT}" stroke-width="3"/>`; if (op > 0.3) g += `<rect x="${n(i * 26 + lk[0] * 5 - 4)}" y="${n(-18 + lk[1] * 5 - 10)}" width="8" height="20" fill="#17152e"/>`; }
    if (o.meh) for (const i of [-1, 1]) g += `<rect x="${i * 26 - 15}" y="-36" width="30" height="${n(30 - 28 * op)}" fill="${C}" stroke="${OUT}" stroke-width="3"/>`;
    g += `<rect x="-7" y="6" width="14" height="9" fill="#ff8fab" stroke="${OUT}" stroke-width="2"/><path d="M -14 22 L -7 26 L 0 20 L 7 26 L 14 22" stroke="${OUT}" stroke-width="3" fill="none"/>`;
    for (const i of [-1, 1]) for (const k of [-1, 0, 1]) g += `<line x1="${i * 34}" y1="${16 + k * 8}" x2="${i * 84}" y2="${12 + k * 14}" stroke="#fff" stroke-width="3" opacity=".9"/>`;
  }
  g += `</g>`;
  if (o.lick && !o.back) g += BK(n(-36 + Math.sin(t * 6) * 4), -128, n(-2 + Math.sin(t * 6) * 4), -90, BL, 6);
  return g + `</g>`;
}
function PEEK(x, s, t, c = 'orange', y = 1080) {
  const P = CATC[c], k = Math.sin(t * 1.3 + x) * 6, op = blink(t, x * 0.01);
  return `<g transform="translate(${x},${n(y + k)}) scale(${s})">` + BK(-60, -212, -26, -170, P[0], 8) + BK(26, -212, 60, -170, P[0], 8) + BK(-70, -176, 70, -60, P[0], 14)
    + `<rect x="-38" y="${n(-140 - 13 * op)}" width="24" height="${n(26 * op)}" fill="#c8f06a" stroke="${OUT}" stroke-width="3"/><rect x="14" y="${n(-140 - 13 * op)}" width="24" height="${n(26 * op)}" fill="#c8f06a" stroke="${OUT}" stroke-width="3"/><rect x="-30" y="-148" width="8" height="18" fill="#17152e"/><rect x="22" y="-148" width="8" height="18" fill="#17152e"/><rect x="-7" y="-112" width="14" height="9" fill="#ff8fab"/>`
    + BK(-66, -74, -16, -50, P[2], 6) + BK(16, -74, 66, -50, P[2], 6) + `</g>`;
}
// split rooms in the In This Town palette: pastel walls, wood floor, studded skirting
const BPAST={'#3a4a5a':'#d9e8ff','#2a3a5a':'#c9e4ff','#4a3a2a':'#ffe9c7','#5a3a4a':'#ffd6dc','#5a4a3a':'#fff1c9','#6a4a3a':'#ffe1d1'};
function SPLIT2(t,o){const L=BPAST[o.bgL||'#3a4a5a']||o.bgL,R=BPAST[o.bgR||'#4a3a2a']||o.bgR;
  let g=`<rect width="960" height="1080" fill="${L}"/><rect x="960" width="960" height="1080" fill="${R}"/><rect x="0" y="1000" width="1920" height="80" fill="#c7a07a"/><rect x="0" y="980" width="1920" height="22" fill="#fff" stroke="${BOUT}" stroke-width="3"/>`;
  for(let x=30;x<1920;x+=110)g+=`<ellipse cx="${x}" cy="976" rx="9" ry="4" fill="#ddd" stroke="${BOUT}" stroke-width="2"/>`;
  g+=GLOW(480,300,320,'#fff6d8',.25)+GLOW(1440,300,320,'#ffd9a8',.25);
  g+=o.L+o.R;if(o.extra)g+=o.extra;
  g+=`<rect x="955" width="10" height="1080" fill="${BOUT}"/>`;
  if(o.str)g+=STR(o.str[0],o.str[1],o.str[2],o.str[3],o.str[4],t,Object.assign({sag:120},o.so||{}))+KNOT(o.str[0],o.str[1],o.str[4])+KNOT(o.str[2],o.str[3],o.str[4]);
  return g}
