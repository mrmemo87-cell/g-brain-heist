(()=>{
const I={ar:0,en:1,ru:2},D=document,$=s=>D.querySelectorAll(s);
function set(l){D.documentElement.lang=l;D.documentElement.dir=l==='ar'?'rtl':'ltr';
$('[data-t]').forEach(e=>{const v=T[e.dataset.t];if(v)e.textContent=v[I[l]]});
$('.langs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===l));
try{localStorage.setItem('akLang',l)}catch(e){}}
let l=null;try{l=localStorage.getItem('akLang')}catch(e){}
if(!(l in I)){const n=(navigator.language||'').slice(0,2);l=n==='ar'?'ar':(n==='ru'||n==='ky'||n==='kk')?'ru':'en'}
$('.langs button').forEach(b=>b.onclick=()=>set(b.dataset.l));set(l);
const z=D.getElementById('zoom');$('.pg').forEach(b=>b.onclick=()=>{z.querySelector('img').src=b.querySelector('img').src;z.showModal()});
z.onclick=()=>z.close();
const s=D.getElementById('song');if(s){const a=new Audio('/arabic-kids/kg/audio/mimo-song.mp3'),i=s.querySelector('.ic'),f=()=>{const p=!a.paused;i.textContent=p?'❚❚':'▶';s.setAttribute('aria-pressed',p)};
s.onclick=()=>a.paused?a.play():a.pause();a.onplay=a.onpause=a.onended=f}
})();
