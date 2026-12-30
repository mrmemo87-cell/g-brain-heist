// The rebuilt practice pages must not share a class name with any older style file: style files stay loaded for the
// whole visit, so a shared name lets one page restyle another (Visual & UX Bible 1.35.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync,statSync} from 'node:fs';import {join} from 'node:path';
const mine=['src/styles/ielts-reading.css','src/styles/ielts-listening.css','src/styles/ielts-writing.css','src/styles/ielts-speaking.css','src/styles/ielts-account.css','src/styles/ielts-prime.css','src/styles/ielts-today.css','src/styles/ielts-course-route.css','src/styles/ielts-school-home.css'];
const walk=d=>readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?(n==='node_modules'?[]:walk(p)):p.endsWith('.css')?[p]:[];});
const classes=f=>new Set([...readFileSync(f,'utf8').matchAll(/\.([a-z]{2,4}-[a-zA-Z0-9_-]+)/g)].map(m=>m[1]).filter(c=>!c.startsWith('is-')&&!c.startsWith('has-')));
test('rebuilt practice pages share no class name with other style files',()=>{
 const own=new Set(mine.flatMap(f=>[...classes(f)]));const allowed=new Set(['ic-btn']);
 const clashes=[];
 for(const f of [...walk('src'),...walk('components')]){if(mine.includes(f.replaceAll('\\','/')))continue;for(const c of classes(f))if(own.has(c)&&!allowed.has(c))clashes.push(`${c} in ${f}`);}
 assert.deepEqual(clashes,[]);
});
test('each rebuilt page keeps to its own prefixes',()=>{
 const ok={'ielts-reading.css':/^(rd|rdr)-/,'ielts-listening.css':/^(ls|rd)-/,'ielts-writing.css':/^(wrp|rd|rdr|ls)-/,'ielts-speaking.css':/^(spk|rd|ls)-/,'ielts-prime.css':/^(ipr|ic)-/,'ielts-today.css':/^ity-/,'ielts-course-route.css':/^icr-/,'ielts-school-home.css':/^ish-/};
 for(const [file,re] of Object.entries(ok))for(const c of classes('src/styles/'+file))assert.match(c,re,`${c} in ${file}`);
});
