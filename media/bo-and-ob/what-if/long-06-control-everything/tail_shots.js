/* ===== shots: What If You Could Control Everything? ===== */
// screen overlays (OSD, captions) are drawn as a HUD outside the camera so zooms never crop them
let HUD='';const HUDW=f=>(...a)=>{HUD+=f(...a);return ''};
PAUSEFX=HUDW(PAUSEFX);REWFX=HUDW(REWFX);FFFX=HUDW(FFFX);OSDBIG=HUDW(OSDBIG);TAG=HUDW(TAG);
const GRAY=s=>`<g filter="url(#gray)">${s}</g>`;
// you, holding the remote in your right hand (on = lit button index)
const YREM=(o,on,t=0)=>{const q=Object.assign({x:960,y:905,face:0,aR:100,look:[0,0]},o);const [hx,hy]=HANDP(q.x,q.y,q.s||1,1,q.aR);return YOU(q)+HREM(hx,hy,q.s||1,t,on)};
const YL=(o={},on)=>{const q=Object.assign({x:480,y:1000,face:.4,smile:.2,brow:.3,open:1,aR:100,look:[.6,0]},o);const [hx,hy]=HANDP(q.x,q.y,1,1,q.aR);return YOU(q)+(on===false?'':HREM(hx,hy,1,0,on))};
const SIS=(o={})=>WOMAN('#6fb3d9','#f3efe6',Object.assign({x:1440,y:1000,face:-.4,bun:0,bow:1,smile:.2,brow:.4,open:1,aL:40,aR:160,look:[-.6,0]},o))+PHONEAT(1440,1000,1);
const FRI=(o={})=>MAN('#e88f5a','#3b4256',Object.assign({x:1440,y:1000,face:-.4,smile:.7,brow:-.1,open:1,aL:40,aR:160,look:[-.6,0]},o))+PHONEAT(1440,1000,1);
const PART=(o={})=>PARTNER(Object.assign({x:1440,y:1000,face:-.4,smile:.1,brow:.4,open:1,aL:40,look:[-.6,0]},o));
const TALK=(t,k=9)=>.3+.3*Math.abs(Math.sin(t*k));
function CLAP(x,y,s,txt,t,t0){if(t<t0)return '';const k=BO((t-t0)/.3),a=t-t0<.5?-25+50*es(t,t0+.2,t0+.4):0;return `<g transform="translate(${x},${y}) scale(${n(s*k)})"><rect x="-200" y="-120" width="400" height="260" rx="14" fill="#1d1b2a" stroke="${OUT}" stroke-width="8"/>${T(0,10,'SCENE: SMALL TALK',30,'#fff',{flat:1})}${T(0,90,txt,64,'#ffd54d',{flat:1})}<g transform="translate(-200,-120) rotate(${n(a)})"><rect x="0" y="-60" width="400" height="60" rx="8" fill="#fff" stroke="${OUT}" stroke-width="6"/>${[0,1,2,3,4].map(i=>`<polygon points="${20+i*80},-60 ${60+i*80},-60 ${30+i*80},0 ${-10+i*80},0" fill="#1d1b2a"/>`).join('')}</g></g>`}
function CROWN(x,y,s){return `<g transform="translate(${x},${y}) scale(${s})"><path d="M -70 30 L -80 -40 L -40 0 L 0 -60 L 40 0 L 80 -40 L 70 30 Z" fill="#ffd54d" stroke="${OUT}" stroke-width="7" stroke-linejoin="round"/><circle cx="0" cy="-60" r="10" fill="#ff5f8f"/></g>`}
function CARD4(x,y,icon,c,txt,t,t0){if(t<t0)return '';const k=BO((t-t0)/.35);return `<g transform="translate(${x},${y}) scale(${n(k)})"><rect x="-380" y="-100" width="760" height="200" rx="28" fill="#14102e" stroke="${c}" stroke-width="7"/><circle cx="-290" cy="0" r="62" fill="${c}"/><g transform="translate(-290,0) scale(1.5)">${ICON(icon,'#14102e')}</g>${T(60,16,txt,42,'#fff',{flat:1})}</g>`}
function SNAP(t,a,b){return t>a&&t<b?FFFX(t,'▶▶| SKIP'):''}
function TEASEC(t,u){let g=PLAIN('#2a1d4a','#05040f')+dust(t);const L=[['HOW FAST POWER','CHANGES YOU'],['WHO YOU’D','MUTE FIRST'],['THE ONE THING','IT CAN’T TOUCH']];
  L.forEach((l,i)=>{if(u>.1+i*.27){const k=BO((u-.1-i*.27)*6),c=[GOLD,'#ff5f8f','#8fe07a'][i];g+=`<g transform="translate(${480+i*480},540) scale(${n(k)})"><rect x="-210" y="-230" width="420" height="460" rx="40" fill="#14102e" stroke="${c}" stroke-width="8"/>${T(0,-150,l[0],36,'#fff',{flat:1})}${T(0,-95,l[1],40,c)}`;
    g+=i===0?CROWN(0,80,1.2):i===1?`<g transform="translate(0,70)"><circle r="80" fill="${c}"/><g transform="scale(2.6)">${ICON(2,'#14102e')}</g></g>`:`<g>${T(0,90,'?',150,c)}</g>`;g+=`</g>`}});
  return g+PEEK(1650,1,t,'orange')+PEEK(260,.9,t,'grey')}
function STREETR(t,u){let g=`<rect width="1920" height="1080" fill="url(#daysky)"/>${CITYMINI(0,260,1920,520)}<rect x="0" y="${FLOOR}" width="1920" height="175" fill="#8d8aa0"/>`;
  const P=[[220,'#7fa86b',0],[520,'#c27aa8',1],[820,'#3b4256',0],[1120,'#e88f5a',1],[1420,'#6fb3d9',0],[1720,'#d9a03a',1]];
  P.forEach(([x,c,w],i)=>{const k=es(u,.1+i*.08,.2+i*.08),q={x,y:905,s:.8,face:i%2?-.3:.3,smile:.8,brow:-.2,open:blink(t,i),aR:lerp(8,130,k),look:[0,-.3]};g+=(w?WOMAN:MAN)(c,'#ffd36b',q);const [hx,hy]=HANDP(x,905,.8,1,q.aR);g+=HREM(hx,hy,.8,t,k>.9?i%4:null)});
  return g+CAT(960,1010,.6,t,{look:[0,-.4]})}
function PHONELOG(t,id){return SOFAU(t,{night:1,aR:150,y:{smile:-.2,brow:.6,look:[0,.4]}})+'<rect width="1920" height="1080" fill="#05040f" opacity=".55"/>'+PH(960,560,.95,`<rect x="-230" y="-440" width="460" height="110" rx="30" fill="#ece7f6"/>${T(0,-370,'Today',38,OUT,{flat:1})}`+[['Sister','SKIPPED ▶▶|','#6fb3d9'],['Sam','SKIPPED ▶▶|','#e88f5a'],['❤ Partner','SKIPPED ▶▶|','#5b8bd9'],['Mum','MUTED','#c27aa8'],['Group chat','MUTED','#7fa86b']].map(([s,l,c],i)=>`<g opacity="${n(es(t,at(id,.05+i*.15),at(id,.1+i*.15)))}"><rect x="-210" y="${-300+i*130}" width="420" height="110" rx="16" fill="#fff" stroke="#e0dbea" stroke-width="2"/><circle cx="-150" cy="${-245+i*130}" r="30" fill="${c}"/>${T(-100,-250+i*130,s,30,OUT,{a:'start',flat:1})}${T(-100,-212+i*130,l,24,'#e8344a',{a:'start',flat:1})}</g>`).join(''))}
function NOISE(x,y,t,c='#ffd54d'){let g='';for(let k=0;k<3;k++){const u=((t*1.5+k/3)%1);g+=`<path d="M ${n(x+u*120)} ${n(y-u*60)} q 30 50 0 100" stroke="${c}" stroke-width="6" fill="none" opacity="${n(1-u)}"/>`}return g}
function SHOTS(){const S=[];const A=(s,d,c,f,fx)=>S.push([s,d,c||[960,540,1.02,960,540,1.08],f||0,fx||{}]);
  // COLD OPEN
  A(0,t=>{const u=U(t,'n01');return CDEFS+OFFC(t,{fall:es(u,.08,.3),shock:u>.25})+TAG(960,140,'30 PEOPLE WATCHING','#fff',t,at('n01',.7),D.total,46)+PEEK(140,.9,t,'orange')},[960,560,1.25,1000,620,1.05],.5,{shakeAt:at('n01',.25)});
  A(at('n02'),t=>{const u=U(t,'n02'),k=es(u,.15,.45);return CDEFS+OFFC(t,{fall:1-.35*k,shock:1})+`<rect width="1920" height="1080" fill="#05040f" opacity="${n(.35*k)}"/>`+REMOTE(1260,lerp(900,560,k),lerp(.3,.95,k),t,{labels:1,on:u>.7?Math.floor((u-.7)/.06)%4:null})+PEEK(140,.9,t,'orange')+TAG(1260,150,'IN YOUR POCKET','#ffd54d',t,at('n02',.2),D.total,44)},[1060,600,1.2,1180,560,1.35],0,{snap:1});
  A(at('n03'),t=>{const u=U(t,'n03'),r=u>.08&&u<.45;const ta=at('n03',.42),tk=es(t,ta,ta+.3)*(1-es(t,at('n04',.05),at('n04',.3)));return CDEFS+OFFC(t,{fall:u<.1?1:1-es(u,.1,.45),shock:u<.45,y:u>.5?{smile:.9,brow:-.2}:null})+(r?REWFX(t):'')+PEEK(140,.9,t,'orange')+((HUD+=tk>0?`<g opacity="${n(tk)}"><rect x="0" y="40" width="1920" height="300" fill="#05040f" opacity=".55"/>${POP('WHAT IF YOU COULD',960,150,86,'#fff',t,ta)}${POP('CONTROL EVERYTHING?',960,280,118,'#ffd54d',t,ta+.15)}</g>`:''),'')},[960,580,1.1,960,560,1.15]);
  A(at('n04'),t=>{const u=U(t,'n04'),on=u<.28?null:u<.38?1:u<.48?0:u<.58?2:u<.68?3:null;let sc=OFFC(t,{y:{aR:100,smile:.8,brow:-.1,look:[0,-.2]}})+HREM(...HANDP(960,905,1,1,100),1,t,on)+CAT(1250,905,.6,t,{look:[-.6,-.3]});if(on===1)sc=GRAY(sc)+PAUSEFX(t);if(on===0)sc+=REWFX(t);if(on===3)sc+=FFFX(t,'▶▶| SKIP');if(on===2)sc+=MUTEICON(1500,300,.9,t,at('n04',.48));
    return CDEFS+sc+POP('TIME',420,300,92,'#7fd0ff',t,at('n04',.72),-6)+POP('NOISE',1500,300,92,'#ff5f8f',t,at('n04',.8),6)+POP('PEOPLE',960,170,96,'#ffd54d',t,at('n04',.88),-3)},[960,560,1.25,960,540,1.05]);
  A(at('n05'),t=>{const u=U(t,'n05');let g;if(u<.36)g=OFFC(t,{admire:at('n05'),y:{shades:1,smile:1,brow:-.5,aR:40}})+CROWN(960,440,es(u,.05,.2))+POP('POWER 👑',960,160,90,'#ffd54d',t,at('n05',.1));
    else if(u<.62)g=TRAINC(t,{loud:1,rem:2,muted:at('n05',.42)})+CAT(1200,905,.5,t,{look:[-.8,-.2]})+POP('WHO YOU’D MUTE',960,160,84,'#ff5f8f',t,at('n05',.38));
    else g=CATWALK(t,es(u,.62,1),{btn:1})+PAUSEFX(t)+POP('THE ONE THING IT CAN’T TOUCH',960,160,72,'#8fe07a',t,at('n05',.66));return CDEFS+g},[960,560,1.1,960,540,1.18],0,{shakeAt:at('n05',.37)});
  // 7:00 AM
  const BEDHAND=HANDP(760,905,1,1,100);
  A(at('n06'),t=>{const u=U(t,'n06'),p=u>.3,y={aR:100,y:{aR:100,open:u>.55?.08:blink(t,.4),smile:u>.55?.6:-.3,brow:u>.55?-.1:.8}};const sc=BEDC(t,Object.assign({ring:!p},y))+HREM(BEDHAND[0],BEDHAND[1],1,t,p&&u<.45?1:null);
    return CDEFS+(p?GRAY(sc)+CAT(1120,770,.7,t,{sleep:1})+PAUSEFX(t)+(u>.55?[0,1,2].map(i=>{const q=((t*.4+i/3)%1);return T(860+q*60,420-q*90,'z',40+i*8,'#fff',{op:n(1-q),flat:1})}).join(''):''):sc+CAT(1120,770,.7,t,{sleep:1}))+TAG(960,160,'+3 HOURS','#ffd54d',t,at('n06',.8),D.total,50)},[1100,600,1.15,900,620,1.3],.3);
  A(at('n07'),t=>{const u=U(t,'n07');return CDEFS+BEDC(t,{ring:u>.35&&u<.75,aR:u>.5?170:100,y:{aR:u>.5?170:100,aL:u>.5?170:8,smile:.9,brow:-.2,open:u>.5?.1:1}})+(u<.5?HREM(BEDHAND[0],BEDHAND[1],1,t,null):'')+CAT(1120,770,.7,t,{look:[-.5,-.3]})+(u>.2&&u<.45?OSDBIG(t,'▶ PLAY','#8fe07a'):'')},[1000,600,1.1,1100,640,1.2],0,{snap:1});
  A(at('n08'),t=>CDEFS+BEDC(t,{aR:30,y:{smile:1.1,brow:-.4,face:.2,look:[.3,0]}})+CAT(1120,770,.7,t,{look:[-.8,-.3]})+((HUD+=POP('BEST MORNING EVER',960,180,84,'#ffd54d',t,at('n08',.5),-3)),''),[860,560,1.35,860,540,1.5]);
  A(at('n09'),t=>{const u=U(t,'n09'),p=u<.72,P=PARTNER({x:560,y:905,face:.5,smile:.2,brow:.2,open:p?.5:.4,look:[.7,0],aL:160,mouth:.8});
    const Y=YOU({x:1120,y:905,face:-.5,smile:.8,brow:-.1,open:blink(t,.9),aL:u>.35?100:8,look:[-.7,.3]});
    let g=p?GRAY(kitchenSet(t,false)+P)+Y+TABLE:KITCHEN(t,{chars:P+Y});
    g+=`<ellipse cx="1000" cy="712" rx="70" ry="16" fill="#fff" stroke="${OUT}" stroke-width="4"/><ellipse cx="985" cy="706" rx="22" ry="12" fill="#fff"/><circle cx="985" cy="706" r="9" fill="#ffc84d"/><rect x="1005" y="700" width="40" height="10" rx="4" fill="#c0573a"/>`;
    if(u>.35)g+=`<g transform="translate(1000,600) rotate(-8)"><rect x="-60" y="-40" width="120" height="80" fill="#3a7bd5" stroke="${OUT}" stroke-width="4"/><line x1="0" y1="-40" x2="0" y2="40" stroke="${OUT}" stroke-width="3"/></g>`;
    g+=CAT(lerp(1500,1750,es(u,0,.6)),905,.75,t,{look:[-.8,-.2]});
    return CDEFS+g+(p?PAUSEFX(t):'')+TAG(960,160,u<.35?'FULL BREAKFAST':'A WHOLE CHAPTER','#fff',t,at('n09',u<.35?.08:.35),at('n09',u<.35?.34:.7),40)+(u>.72&&u<.9?OSDBIG(t,'▶ PLAY','#8fe07a'):'')},[960,560,1.1,1000,560,1.18]);
  // 8:30 AM — the train
  A(at('n10'),t=>CDEFS+TRAINC(t,{loud:1})+CAT(1200,905,.5,t,{look:[-.8,-.2]})+TAG(520,140,'SPEAKERPHONE 📢','#ff5f5f',t,at('n10',.25),D.total,40),[760,540,1.15,600,520,1.3],.3);
  A(at('s1'),t=>CDEFS+TRAINC(t,{loud:1,s:{mouth:one('s1')(t)}})+CAT(1200,905,.5,t,{look:[-.8,-.2]})+BUB(620,170,'And then she took the dog. The dog, KEVIN.',t,at('s1')+.05,{size:34}),[620,500,1.35,620,490,1.45],0,{snap:1});
  A(at('n11'),t=>CDEFS+TRAINC(t,{loud:1,rem:2,muted:at('n11',.08)})+CAT(1200,905,.5,t,{look:[-.8,-.2]}),[800,520,1.15,640,500,1.3]);
  A(at('n12'),t=>CDEFS+TRAINC(t,{loud:1,rem:2,muted:-1,smiles:t>at('n12',.15),smug:t>at('n12',.45)})+CAT(1200,905,.5,t,{look:[.8,-.3]})+TAG(1420,200,'POWERFUL','#ffd54d',t,at('n12',.75),D.total,52),[960,540,1.0,1250,540,1.3]);
  A(at('n13'),t=>{const u=U(t,'n13');return CDEFS+TRAINC(t,{loud:1,rem:u<.55?2:null,muted:-1,crier:1,y:{aR:lerp(110,30,es(u,.6,.85)),smile:-.1,brow:u>.55?.9:.6,look:[.8,0]}})+(u>.55?`<circle cx="1500" cy="620" r="${n(60+6*Math.sin(t*6))}" fill="none" stroke="#ff5f8f" stroke-width="6" stroke-dasharray="14 10"/>`:'')+TAG(960,140,'…YOU STOP.','#fff',t,at('n13',.85),D.total,60)},[1300,520,1.15,1600,540,1.45]);
  // 10:00 AM — work, rewind everything
  A(at('n14'),t=>{const u=U(t,'n14');let g;
    if(u<.33)g=OFFC(t,{glazed:1,y:{mouth:u<.25?TALK(t):0,smile:.8,aR:120}})+BUB(960,220,'So a spreadsheet walks into a bar…',t,at('n14',.03),{size:34,t1:at('n14',.28)})+TAG(960,120,'THE JOKE: FLOPPED','#ff5f5f',t,at('n14',.2),at('n14',.33),40);
    else if(u<.6)g=OFFC(t,{y:{smile:-.5,brow:1.1,open:1.1,aR:120,look:[.3,-.3]}})+`<g transform="translate(960,300) scale(.75) translate(-960,-470)">`+CARD(960,470,['TO: THE WRONG SARAH','“ugh, Sarah AGAIN”'],RED,t,at('n14',.35))+`</g>`+PEEK(300,1,t,'orange');
    else g=OFFC(t,{shock:1,y:{smile:-.4,brow:1,aR:40}})+BUB(960,220,'Thanks, Mum!',t,at('n14',.62),{size:40});
    const rw=(u>.27&&u<.33)||(u>.53&&u<.6)||u>.8;return CDEFS+g+(rw?REWFX(t):'')+(u>.8?TAG(1400,140,'×3','#7fd0ff',t,at('n14',.8),D.total,60):'')},[960,540,1.05,960,540,1.12]);
  A(at('n15'),t=>{const u=U(t,'n15');return CDEFS+(u<.55?OFFC(t,{admire:at('n15',.1),y:{shades:1,smile:1,brow:-.4,aR:40}})+TAG(960,140,'SMOOTHEST PERSON ALIVE','#ff9db5',t,at('n15',.2),D.total,46):OFFC(t,{y:{mouth:TALK(t),smile:.9,brow:-.2,aR:60,look:[.6,0]}})+CLAP(1460,420,.75,'TAKE 27',t,at('n15',.55))+BUB(700,240,'Nice weather, huh?',t,at('n15',.62),{size:34})+CAT(1250,905,.6,t,{c:'black',look:[-.6,-.3]}))},[960,560,1.1,960,540,1.2]);
  A(at('n16'),t=>{const u=U(t,'n16'),rw=[.12,.3,.48].some(f=>u>f&&u<f+.06);return CDEFS+OFFC(t,{admire:at('n16',.55),y:{shades:u>.55?1:0,smile:u>.55?1:.4,brow:u>.55?-.4:.2,aR:u>.55?40:100}})+(rw?REWFX(t):'')+TAG(960,140,'SAME MORNING ×4','#7fd0ff',t,at('n16',.1),at('n16',.55),56)+TAG(960,140,'NEVER LOOKED SO COOL 😎','#ffd54d',t,at('n16',.58),D.total,56)},[960,560,1.05,960,520,1.25]);
  // 11:00 AM — Greg
  A(at('q1'),t=>CDEFS+MEETC(t,{slide:1,gm:one('q1')(t)})+PEEK(150,.8,t,'grey')+BUB(1360,220,'Slide one of eighty-four…',t,at('q1')+.3,{size:34}),[960,520,1.1,960,520,1.2],.3);
  A(at('n17'),t=>{const u=U(t,'n17');return CDEFS+MEETC(t,{slide:u>.88?Math.min(84,1+Math.floor((u-.88)*700)):1,gm:u>.88?TALK(t,30):TALK(t,4)*.6})+PEEK(150,.8,t,'grey')+TAG(500,690,'40 MINUTES','#ff5f5f',t,at('n17',.3),D.total,46)+SNAP(t,at('n17',.86),D.total)},[960,540,1.0,960,540,1.06]);
  A(at('n18'),t=>{const u=U(t,'n18');return CDEFS+MEETC(t,{slide:84,gm:u>.4&&u<.75?TALK(t,5):0,faces:u>.4})+(u<.3?FFFX(t,'▶▶ ×32'):'')+BUB(1360,220,'And that concludes my forty minutes.',t,at('n18',.4),{size:32})+PEEK(150,.8,t,'grey')},[960,540,1.0,960,600,1.12]);
  A(at('n19'),t=>{const u=U(t,'n19');return CDEFS+PLAIN('#4a3a2a','#140f0a')+GLOW(960,500,500,GOLD,.25+.1*Math.sin(t*3))+dust(t,GOLD)+YREM({aR:lerp(100,165,es(u,.2,.4)),smile:1,brow:-.4,face:0,look:[0,-.2]},3,t)+CROWN(960,440,es(u,.5,.65))+CAT(1480,905,.85,t,{look:[-.8,-.2]})+TAG(960,140,'A LITTLE BIT LIKE A GOD','#ffd54d',t,at('n19',.55),D.total,52)},[960,560,1.2,960,520,1.05]);
  A(at('n20'),t=>{const u=U(t,'n20');return CDEFS+OFFC(t,{glazed:1,y:{smile:.8,brow:-.8,aR:120,look:[.6,-.1]}})+CROWN(960,440,1)+`<rect width="1920" height="1080" fill="#a01030" opacity="${n(.28*es(u,.3,.7))}"/>`+TAG(960,140,'IT STARTS TO CHANGE YOU','#ff5f5f',t,at('n20',.4),D.total,60)},[960,520,1.1,960,420,1.6],0,{shakeAt:at('n20',.4)});
  // 1:00 PM — skip, skip, skip
  A(at('n21'),t=>{const u=U(t,'n21');return CDEFS+SPLIT2(t,{L:YL({smile:.1,brow:.4},u>.8?3:null),R:SIS({mouth:u<.8?TALK(t):0,brow:.9,smile:-.4}),bgL:'#3a4a5a',bgR:'#2a3a5a'})+TAG(1440,160,'YOUR SISTER: “MY WEEK…”','#6fb3d9',t,at('n21',.15),D.total,36)+SNAP(t,at('n21',.8),D.total)},[960,560,1.05,960,560,1.1]);
  A(at('n22'),t=>{const u=U(t,'n22');return CDEFS+SPLIT2(t,{L:YL({smile:0,brow:.5,open:.5},u>.8?3:null),R:FRI({mouth:u<.8?TALK(t):0})+CAT(1760,1000,.6,t,{c:'black',look:[-.6,-.3]}),bgL:'#3a4a5a',bgR:'#4a3a2a'})+BUB(1440,200,'Did I ever tell you about the time…',t,at('n22',.1),{size:30,t1:at('n22',.8)})+SNAP(t,at('n22',.8),D.total)},[960,560,1.05,960,560,1.1],0,{whip:1});
  A(at('n23'),t=>{const u=U(t,'n23');return CDEFS+SPLIT2(t,{L:YL({smile:-.3,brow:1,face:.3},u>.88?3:null),R:PART({mouth:u>.2&&u<.4?TALK(t):0,smile:-.2,brow:.8}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+BUB(1440,200,'We need to talk.',t,at('n23',.2),{size:40,t1:at('n23',.88)})+SNAP(t,at('n23',.88),D.total)},[960,560,1.05,560,640,1.45]);
  A(at('n24'),t=>{const u=U(t,'n24');return CDEFS+SPLIT2(t,{L:YL({smile:.1,brow:.3},u>.72?3:null),R:PART({mouth:u<.72?TALK(t):0,smile:-.3,brow:.9}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+(u>.72&&u<.82?FFFX(t,'▶▶| SKIP'):'')+TAG(960,140,'NOT DANGER.','#fff',t,at('n24',.45),at('n24',.7),58)+TAG(960,140,'DISCOMFORT.','#ff5f5f',t,at('n24',.72),D.total,72)},[960,560,1.05,700,600,1.3]);
  A(at('n25'),t=>CDEFS+VIG4(t,U(t,'n25'))+TAG(960,1000-930,'IT’S WHAT WE ALREADY TRY TO DO','#ffd54d',t,at('n25',.75),D.total,48),[960,540,1.0,960,540,1.06]);
  // 3:00 PM — everyone has one
  A(at('n26'),t=>CDEFS+STREETR(t,U(t,'n26'))+TAG(960,140,'EVERYONE WOKE UP WITH ONE','#ffd54d',t,at('n26',.6),D.total,46),[960,560,1.0,960,560,1.08],.3);
  A(at('n27'),t=>CDEFS+FAMC(t,U(t,'n27')),[960,540,1.0,960,560,1.08],0,{whip:1});
  A(at('n28'),t=>CDEFS+FOOTY(t,U(t,'n28'))+PEEK(160,.8,t,'black'),[960,540,1.0,960,540,1.06],0,{whip:1});
  A(at('n29'),t=>CDEFS+POLIT(t,U(t,'n29'))+PEEK(1780,.7,t,'grey'),[960,560,1.0,960,560,1.08],0,{whip:1});
  A(at('n30'),t=>CDEFS+MOTOR(t,U(t,'n30'))+CAT(1500,690,.55,t,{look:[-.8,.2]})+PAUSEFX(t)+TAG(960,180,'🥪 SANDWICH BREAK','#ffd54d',t,at('n30',.5),D.total,44),[960,600,1.0,960,600,1.12],0,{whip:1});
  A(at('n31'),t=>{const u=U(t,'n31');return CDEFS+CATWALK(t,u,{btn:u>.72?2:u>.42?1:null,meow:u>.72?.72:0})+(u>.42&&u<.72?PAUSEFX(t):'')+(u>.72?MUTEICON(1500,300,.9,t,at('n31',.72)):'')},[960,560,1.05,900,560,1.12],0,{snap:1});
  A(at('n32'),t=>{const u=U(t,'n32');return CDEFS+PLAIN('#4a3a2a','#140f0a')+GLOW(960,600,420,GOLD,.25)+dust(t,GOLD)+CAT(960,1000,2,t,{look:[0,0]})+CROWN(960,470,es(u,.4,.55)*1.1)+POP('CATS HAVE ALWAYS',960,150,80,'#fff',t,at('n32',.05))+POP('BEEN IN CONTROL.',960,250,90,GOLD,t,at('n32',.35))},[960,560,1.12,960,520,1.0]);
  A(at('n33'),t=>{const u=U(t,'n33');return CDEFS+SOFAU(t,{cat:0,aR:100,y:{smile:-.2,brow:.8,look:[.6,.2]}})+REMOTE(1240,792,.32,t,{rot:-90})+CAT(1240,800,.6,t,{look:[-.6,-.2]})+(u>.3?`<g transform="translate(${n(HANDP(960,900,1,1,100)[0]+6)},${n(HANDP(960,900,1,1,100)[1]-30)})">${T(0,-90,'NO SIGNAL',30,'#ff5f5f')}</g>`:'')+HREM(...HANDP(960,900,1,1,100),1,t,null)+TAG(960,150,'COINCIDENCE?','#fff',t,at('n33',.55),D.total,48)+TAG(960,240,'ABSOLUTELY NOT.','#ffd54d',t,at('n33',.8),D.total,54)},[1100,620,1.2,1180,640,1.4]);
  // 7:00 PM — home
  A(at('n34'),t=>CDEFS+MUTEHOME(t,U(t,'n34')),[960,560,1.05,960,540,1.12],.3);
  A(at('n35'),t=>CDEFS+SOFAU(t,{night:1,aR:8,y:{smile:-.3,brow:.6,look:[0,.3]}})+TAG(960,160,'SKIPPED TODAY: 6 HOURS','#9aa0b5',t,at('n35',.2),D.total,44),[960,600,1.05,960,620,1.25]);
  A(at('n36'),t=>{const u=U(t,'n36'),k=es(u,.2,.7);return CDEFS+SOFAU(t,{night:1,aR:8,y:{smile:-.3,brow:.7,look:[0,.3]}})+`<g opacity="${n(.35*k)}">`+SIS({x:330,y:905,face:.4,mouth:TALK(t)*.5,smile:.3,look:[.6,0]})+FRI({x:1600,y:905,face:-.4,mouth:TALK(t,7)*.5,look:[-.6,0]})+PART({x:1350,y:905,face:-.3,smile:.4,look:[-.6,0]})+`</g>`+CAT(700,905,.55,t,{sleep:1})+TAG(960,140,'WHERE THE PEOPLE WERE','#ff9db5',t,at('n36',.45),D.total,56)},[960,600,1.05,960,620,1.2]);
  A(at('n37'),t=>CDEFS+PHONELOG(t,'n37'),[960,520,1.1,960,600,1.25]);
  A(at('n38'),t=>CDEFS+SOFAU(t,{night:1,aR:150,y:{smile:-.2,brow:.8,look:[0,.4]}})+'<rect width="1920" height="1080" fill="#05040f" opacity=".55"/>'+PHONE(960,560,.95,t,{name:'❤ Partner',avatar:'#5b8bd9',msgs:[{at:at('n38')-2,text:'Still need to talk. Whenever you’re ready.'}]})+TAG(960,1010-60,'3 HOURS AGO','#ff9db5',t,at('n38',.05),D.total,44)+PEEK(1600,1,t,'orange'),[960,520,1.15,960,480,1.3]);
  A(at('n39'),t=>{const u=U(t,'n39'),h=lerp(4,7,es(u,0,.8));return CDEFS+KITCHEN(t,{night:1,chars:PARTNER({x:1250,y:905,face:-.3,smile:-.3,brow:.9,open:blink(t,.3),look:[-.5,.3]})})+CLOCKW(560,260,1,h)+CAT(1550,905,.6,t,{look:[-.8,-.2]})+TAG(960,140,'THREE HOURS','#ff9db5',t,at('n39',.05),D.total,64)},[960,560,1.05,1200,560,1.35]);
  // the rewind
  A(at('n40'),t=>{const u=U(t,'n40');const [hx,hy]=HANDP(960,900,1,1,150);return CDEFS+SOFAU(t,{night:1,aR:150,y:{smile:-.2,brow:.9,look:[.2,-.3]}})+HREM(hx,hy,1,t,0)+CLOCKW(400,260,.9,-t*6)+CLOCKW(1520,260,.9,-t*7)+REWFX(t)+PEEK(1650,.8,t,'grey')+POP('“WE NEED TO TALK.”',960,180,70,'#ff9db5',t,at('n40',.7))},[960,560,1.0,960,600,1.2],0,{shake:4});
  A(at('p1'),t=>CDEFS+SPLIT2(t,{L:YL({smile:-.1,brow:.6},null),R:PART({mouth:one('p1')(t),smile:-.2,brow:.8}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+BUB(1440,200,'Hey… we need to talk.',t,at('p1')+.1,{size:40}),[1300,560,1.3,1350,560,1.35],0,{snap:1});
  A(at('n41'),t=>{const u=U(t,'n41');return CDEFS+SPLIT2(t,{L:YL({aR:lerp(100,30,es(u,.2,.5)),smile:0,brow:.5},u<.5?null:false),R:PART({smile:-.2,brow:.8}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+(u>.5?REMOTE(250,1000,.25,t,{rot:-80}):'')+CAT(140,1000,.55,t,{look:[.8,-.3]})+POP('NO SKIP.',480,190,80,'#8fe07a',t,at('n41',.6))},[480,600,1.4,420,620,1.5]);
  A(at('p2'),t=>CDEFS+SPLIT2(t,{L:YL({aR:30,smile:-.2,brow:.7},false),R:PART({mouth:one('p2')(t),smile:-.5,brow:1,look:[-.6,.3]}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+BUB(1440,200,'I’ve been feeling really far away from you lately.',t,at('p2')+.1,{size:30}),[1440,560,1.2,1440,560,1.3]);
  A(at('n42'),t=>CDEFS+SPLIT2(t,{L:YL({aR:30,smile:-.4,brow:1,look:[.6,.2]},false),R:PART({smile:-.4,brow:1,mouth:TALK(t,6)*.7}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+TAG(1440,170,'MORE FUN FOR YOU…','#ff9db5',t,at('n42',.45),D.total,38)+TAG(1440,250,'…LESS OF YOU HERE','#fff',t,at('n42',.7),D.total,38),[960,560,1.05,960,560,1.12]);
  A(at('n43'),t=>{const u=U(t,'n43');let g=PLAIN('#3a2030','#0b0306')+YOU({x:960,y:1060,s:1.3,face:0,smile:-.5,brow:1.1,open:1.1,look:[.3,.2]})+BLUSH(960,1060,1.3,es(u,.3,.6));
    for(let i=0;i<4;i++){const a=t*.8+i*PI/2,r=480;g+=`<g transform="translate(${n(960+Math.cos(a)*r)},${n(520+Math.sin(a)*r*.55)}) scale(${n(.8+.15*Math.sin(t*5+i))})"><circle r="56" fill="${BTNC[i]}" opacity=".9"/><g transform="scale(1.4)">${ICON(i,'#14102e')}</g></g>`}
    return CDEFS+g+TAG(960,120,'AWKWARD. SLOW.','#ff9db5',t,at('n43',.1),D.total,48)+PEEK(1700,.9,t,'orange')},[960,560,1.0,960,500,1.15]);
  A(at('n44'),t=>{const u=U(t,'n44'),k=es(u,.1,.5);return CDEFS+SPLIT2(t,{L:YL({aR:lerp(100,30,k),smile:-.2,brow:.8,look:[.6,.3]},k<.5?null:false),R:PART({smile:-.2,brow:.8}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+(k>=.5?REMOTE(560,1010,.3,t,{rot:-80}):'')+CAT(140,1000,.55,t,{look:[.8,-.3]})+((HUD+=POP('YOU DON’T.',960,200,150,'#ffd54d',t,at('n44',.15))),'')},[600,700,1.5,560,820,2.1],0,{shakeAt:at('n44',.2)});
  A(at('n45'),t=>{const u=U(t,'n45');return CDEFS+SPLIT2(t,{L:YL({aR:30,smile:.1,brow:.6,mouth:(u>.1&&u<.3)||(u>.35&&u<.5)?TALK(t,7):0},false),R:PART({smile:lerp(-.4,.2,u),brow:lerp(1,.4,u),mouth:u>.55?TALK(t,6)*.7:0}),bgL:'#3a4a5a',bgR:'#5a3a4a'})+BUB(480,200,'I’m sorry.',t,at('n45',.1),{size:40,t1:at('n45',.33)})+BUB(480,200,'How long have you felt like this?',t,at('n45',.35),{size:30,t1:at('n45',.55)})+TAG(960,120,'LISTENING… ALL OF IT','#8fe07a',t,at('n45',.6),D.total,40)},[960,560,1.05,960,560,1.1]);
  A(at('n46'),t=>CDEFS+SPLIT2(t,{L:YL({aR:30,smile:.6,brow:-.1},false),R:PART({smile:.6,brow:0}),bgL:'#5a4a3a',bgR:'#6a4a3a'})+CAT(960,1000,.6,t,{sleep:1})+TAG(960,150,'LONGEST CONVERSATION ALL YEAR','#fff',t,at('n46',.1),D.total,40)+TAG(960,240,'AND THE BEST','#ffd54d',t,at('n46',.6),D.total,52),[960,600,1.15,960,560,1.0]);
  A(at('n47'),t=>CDEFS+SPLIT2(t,{L:YL({aR:30,smile:1.1,brow:-.3,open:.3,mouth:t>at('n47',.25)?TALK(t,12)*.8:0,bob:t>at('n47',.25)?-Math.abs(Math.sin(t*9))*10:0},false),R:PART({smile:1.1,brow:-.3,open:.3,mouth:t>at('n47',.25)?TALK(t,11)*.8:0,bob:t>at('n47',.25)?-Math.abs(Math.sin(t*9+1))*10:0}),bgL:'#5a4a3a',bgR:'#6a4a3a'})+CAT(960,1000,.6,t,{look:[0,-.4]})+POP('A REAL LAUGH',960,170,70,'#ffd54d',t,at('n47',.3))+TAG(960,280,'(NO REWIND REQUIRED)','#fff',t,at('n47',.65),D.total,36),[960,560,1.05,960,560,1.12]);
  // 11:00 PM — the drawer
  A(at('n48'),t=>CDEFS+DRAWER(t,U(t,'n48'))+PEEK(1500,1,t,'orange'),[960,600,1.1,960,600,1.2],.3);
  A(at('n49'),t=>{const u=U(t,'n49');return CDEFS+SPLIT2(t,{L:YL({aR:160,smile:.8,brow:-.1},false)+PHONEAT(480,1000,1),R:SIS({mouth:TALK(t),smile:.6,brow:.2}),bgL:'#3a4a5a',bgR:'#2a3a5a'})+TAG(1440,160,'HER WEEK','#fff',t,at('n49',.15),at('n49',.45),40)+TAG(1440,160,'THE NEIGHBOUR’S HEDGE 🌳','#8fe07a',t,at('n49',.55),D.total,36)+CAT(140,1000,.55,t,{look:[.8,-.3]})},[960,560,1.05,960,560,1.1]);
  A(at('n50'),t=>{const u=U(t,'n50'),l=u>.65;return CDEFS+SPLIT2(t,{L:YL({aR:160,smile:l?1.1:.6,brow:-.2,mouth:l?TALK(t,12)*.8:0,bob:l?-Math.abs(Math.sin(t*9))*10:0},false)+PHONEAT(480,1000,1),R:FRI({mouth:l?TALK(t,11)*.8:TALK(t),smile:1,bob:l?-Math.abs(Math.sin(t*9+1))*10:0})+CAT(1760,1000,.6,t,{c:'black',look:[-.6,-.3]}),bgL:'#3a4a5a',bgR:'#4a3a2a'})+BUB(1440,200,'…so I said, “that’s not a duck!”',t,at('n50',.1),{size:30,t1:at('n50',.65)})+POP('HA HA HA',960,200,70,'#ffd54d',t,at('n50',.67))},[960,560,1.05,960,560,1.1],0,{whip:1});
  A(at('n51'),t=>{const u=U(t,'n51');return CDEFS+SOFAU(t,{y:{x:820,smile:1,brow:-.3,open:.4,aR:8,mouth:TALK(t,11)*.5},cat:{look:[-.4,-.3]}})+PART({x:1560,y:905,face:-.4,smile:1,brow:-.2,open:.5,mouth:TALK(t,8)*.5,look:[-.7,0]})+TAG(960,140,'NO SKIPPING TO THE GOOD PART','#fff',t,at('n51',.3),at('n51',.68),50)+TAG(960,140,'THE AWKWARD BITS ARE THE GOOD PART','#ffd54d',t,at('n51',.7),D.total,50)},[960,560,1.05,1100,560,1.2]);
  A(at('n52'),t=>CDEFS+VOLCAT(t,U(t,'n52')),[960,560,1.0,960,500,1.12]);
  A(at('n53'),t=>{const u=U(t,'n53');return CDEFS+SOFAU(t,{y:{x:820,smile:1,brow:-.3,open:.4,aR:8},cat:{look:[-.4,-.3]}})+PART({x:1560,y:905,face:-.4,smile:1,brow:-.2,open:.5,mouth:TALK(t,8)*.6,look:[-.7,0]})+NOISE(1680,420,t)+NOISE(1060,560,t,'#ff9db5')+TAG(960,140,'LOUD.','#fff',t,at('n53',.2),D.total,48)+TAG(960,230,'AND YOU DON’T MIND.','#ffd54d',t,at('n53',.55),D.total,48)},[960,560,1.1,960,580,1.0]);
  A(at('n54'),t=>CDEFS+SOFAU(t,{y:{x:820,smile:.9,brow:-.2,open:.5,aR:8},cat:{look:[.4,.2]}})+PART({x:1560,y:905,face:-.4,smile:.9,brow:-.2,open:.5,look:[-.7,0]})+REMOTE(1240,792,.32,t,{rot:-90})+CAT(1360,800,.5,t,{sleep:1})+TAG(960,140,'THE REMOTE STILL WORKS','#fff',t,at('n54',.05),at('n54',.45),52)+TAG(960,140,'YOU JUST STOPPED NEEDING IT','#ffd54d',t,at('n54',.47),D.total,52),[960,560,1.05,1240,760,1.8]);
  // outro
  A(at('n55'),t=>CDEFS+SOFAU(t,{y:{x:820,smile:.6,brow:.2,open:1,aR:8,look:[.5,-.2]},cat:{look:[-.4,-.3]}})+REMOTE(1240,792,.32,t,{rot:-90,on:Math.floor(t*1.5)%4})+((HUD+=POP('WHICH BUTTON WOULD YOU',960,130,64,'#fff',t,at('n55',.05))+POP('PRESS FIRST?',960,220,80,'#ffd54d',t,at('n55',.3))),''),[960,560,1.05,1180,700,1.5]);
  A(at('n56'),t=>{const u=U(t,'n56');return CDEFS+PLAIN('#4a3a2a','#140f0a')+dust(t,GOLD)+(u<.7?MUTEICON(960,420,2,t,at('n56',.05)):`<g transform="translate(960,420) scale(2)"><circle r="54" fill="#14102e" stroke="#8fe07a" stroke-width="6"/><g transform="scale(1.6)"><path d="M -20 -7 L -10 -7 L 2 -18 L 2 18 L -10 7 L -20 7 Z" fill="#fff"/><path d="M 9 -8 q 8 8 0 16 M 14 -14 q 14 14 0 28" stroke="#8fe07a" stroke-width="4" fill="none" stroke-linecap="round"/></g></g>`)+POP('WHO WOULD YOU MUTE?',960,700,74,'#fff',t,at('n56',.05))+POP('TELL ME IN THE COMMENTS',960,810,56,GOLD,t,at('n56',.35))+POP('…THEN MAYBE UNMUTE THEM.',960,920,56,'#8fe07a',t,at('n56',.7))+CAT(220,560,.9,t,{look:[.6,-.2]})+CAT(1700,560,.85,t,{c:'grey',look:[-.6,-.2]})},[960,540,1.06,960,540,1.0]);
  return S}

function CLOCKW(x,y,s,h){const a=h*PI/6,m=h*2*PI;return `<g transform="translate(${x},${y}) scale(${s})"><circle r="70" fill="#fff" stroke="${OUT}" stroke-width="8"/><line x1="0" y1="0" x2="${n(Math.sin(a)*38)}" y2="${n(-Math.cos(a)*38)}" stroke="${OUT}" stroke-width="9" stroke-linecap="round"/><line x1="0" y1="0" x2="${n(Math.sin(m)*56)}" y2="${n(-Math.cos(m)*56)}" stroke="#e8344a" stroke-width="6" stroke-linecap="round"/></g>`}
function VIG4(t,u){let g=`<rect width="1920" height="1080" fill="#2a2440"/>`;
  const P=[[40,110,'#c9d6e8',1,'PAUSE THE ARGUMENT'],[1080,110,'#e8d6c9',3,'SKIP THE APOLOGY'],[40,580,'#d6e8c9',2,'MUTE THE CRITIC'],[1080,580,'#e8c9d6',0,'REWIND TILL YOU WIN']];
  P.forEach(([x,y,bg,b,lbl],i)=>{const t0=.05+i*.16,on=u>t0+.06,k=es(u,t0-.04,t0);if(k<=0)return;let s=`<rect x="${x}" y="${y}" width="800" height="400" rx="26" fill="${bg}" stroke="${OUT}" stroke-width="7"/><rect x="${x}" y="${y+330}" width="800" height="70" fill="#b9b0c8"/>`;
    const cx=x+400,fy=y+380;
    if(i===0)s+=MAN('#c27aa8','#3b4256',{x:cx-150,y:fy,s:.5,face:.5,smile:-.6,brow:-.8,open:1,mouth:on?0:TALK(t,12),aR:150,look:[.8,0]})+WOMAN('#6fb3d9','#f3efe6',{x:cx+150,y:fy,s:.5,face:-.5,smile:-.6,brow:-.8,open:1,mouth:on?0:TALK(t,11),aL:150,look:[-.8,0]});
    if(i===1)s+=MAN('#e88f5a','#3b4256',{x:cx-60,y:fy,s:.5,face:.3,smile:-.4,brow:.9,open:.6,mouth:on?0:TALK(t,6)*.6,rot:on?0:12,look:[.6,.4]})+(on?'':BUB(cx-40,y+90,'I’m so sorry…',t,0,{size:26}));
    if(i===2)s+=MAN('#7fa86b','#f3efe6',{x:cx,y:fy,s:.5,face:0,smile:-.5,brow:-.7,open:1,aL:160,mouth:on?TALK(t,10):TALK(t,10),look:[0,0]})+(on?'':`<path d="M ${cx+70} ${y+110} q 30 30 0 60 M ${cx+95} ${y+95} q 45 45 0 90" stroke="#ff5f5f" stroke-width="7" fill="none"/>`);
    if(i===3)s+=`<rect x="${cx-150}" y="${y+60}" width="300" height="120" rx="14" fill="#1d1b2a"/>`+T(cx,y+140,on?'0 – 0':'0 – 1',64,'#8fe07a',{flat:1})+YOU({x:cx,y:fy,s:.5,face:0,smile:on?.9:-.5,brow:on?-.3:.9,open:1,look:[0,-.3]});
    if(on){s=(b===1?`<g filter="url(#gray)">${s}</g>`:s)+`<g transform="translate(${x+720},${y+70})"><circle r="46" fill="${BTNC[b]}"/><g transform="scale(1.2)">${ICON(b,'#14102e')}</g></g>`}
    s+=`<rect x="${x+20}" y="${y+20}" width="${lbl.length*22+40}" height="58" rx="12" fill="#05040f" opacity=".7"/>`+T(x+40,y+62,lbl,32,'#fff',{a:'start',flat:1});
    g+=`<g transform="translate(${x+400},${y+200}) scale(${n(k)}) translate(${-x-400},${-y-200})">${s}</g>`});
  g+=YREM({x:960,y:700,s:.55,aR:lerp(100,150,Math.abs(Math.sin(t*3))),smile:.9,brow:-.4,face:0,look:[0,-.2]},Math.floor(u*6.25)%4,t)+CROWN(960,470,.6)+CAT(960,1050,.5,t,{look:[0,-.5]});
  return g}

const NOSUBS=/nosubs/.test(location.search);
function SUBT(t){if(NOSUBS||!window.SUBS)return '';const c=SUBS.find(q=>t>=q.a&&t<q.b);if(!c)return '';
  const size=c.words.reduce((q,w)=>q+w.w.length+1,0)>30?50:58,k=1+.08*Math.max(0,1-(t-c.a)/.15);
  const sp=c.words.map(w=>`<tspan fill="${w.hl?'#ffd54d':'#ffffff'}">${w.w.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</tspan>`).join(' ');
  return `<g transform="translate(960,985) scale(${n(k)})"><text x="0" y="0" font-size="${size}" text-anchor="middle" stroke="#05040f" stroke-width="${Math.round(size/4.5)}" paint-order="stroke" stroke-linejoin="round" letter-spacing="1">${sp}</text></g>`}
let SHOTL=null;
function camT(c,u,t,s,fx){const k=fx.snap?1-Math.pow(1-cl((t-s)/.3),3):E(u),z=lerp(c[2],c[5],k);let cx=lerp(c[0],c[3],k),cy=lerp(c[1],c[4],k);
  let sh=typeof fx.shake==='function'?fx.shake(t):(fx.shake||0);if(fx.shakeAt&&t>fx.shakeAt&&t<fx.shakeAt+.4)sh=8*(1-(t-fx.shakeAt)/.4);
  if(fx.snap&&t-s<.4)sh=Math.max(sh,3*(1-(t-s)/.4));
  cx=cl(cx,960/z,1920-960/z);cy=cl(cy,540/z,1080-540/z);
  const wx=fx.whip&&t-s<.25?(1-E((t-s)/.25))*700:0;
  return `translate(${n(960+Math.sin(t*67)*sh+wx)},${n(540+Math.cos(t*53)*sh)}) scale(${z.toFixed(4)}) translate(${n(-cx)},${n(-cy)})`}
const MBLUR=`<defs><filter id="mblur" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="38 0"/></filter><filter id="gray"><feColorMatrix type="saturate" values="0.1"/></filter></defs>`;
const STAMPS=()=>[[at('n06'),'7:00 AM'],[at('n10'),'8:30 AM'],[at('n14'),'10:00 AM'],[at('q1'),'11:00 AM'],[at('n21'),'1:00 PM'],[at('n26'),'3:00 PM'],[at('n34'),'7:00 PM'],[at('p1'),'1:00 PM · AGAIN'],[at('n48'),'11:00 PM']];
window.renderAt=function(t){
  if(!SHOTL)SHOTL=SHOTS().sort((a,b)=>a[0]-b[0]);
  let i=0;while(i<SHOTL.length-1&&t>=SHOTL[i+1][0])i++;
  const [s,draw,cam,fade,fx]=SHOTL[i],e=i<SHOTL.length-1?SHOTL[i+1][0]:D.total,u=cl((t-s)/Math.max(.1,e-s));
  const blur=fx.whip&&t-s<.2?' filter="url(#mblur)"':'';
  HUD='';let g=DEFS+MBLUR+`<g transform="${camT(cam,u,t,s,fx)}"${blur}>${draw(t,u)}</g>`+HUD;
  if(fade)g+=`<rect width="1920" height="1080" fill="#05040f" opacity="${n(1-es(t,s,s+fade))}"/>`;
  g+=`<rect width="1920" height="1080" fill="url(#vig)"/>`;
  g+=stamp(t,STAMPS());
  if(t>=C.end)g=`<rect width="1920" height="1080" fill="#08071a"/>${T(960,520,'FOLLOW FOR MORE',130,'#ffe14d')}`;else g+=SUBT(t);
  g+=`<rect width="1920" height="1080" fill="#000" opacity="${n(es(t,D.total-.35,D.total-.05))}"/>`;
  document.getElementById('s').innerHTML=g;
};
window.DATA={fps:D.fps,total:D.total};
window.ready=document.fonts.load('600 40px Fredoka').then(()=>{renderAt(+(new URLSearchParams(location.search).get('t')||0));return true});
