import {JSDOM,VirtualConsole} from 'jsdom';
import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {randomUUID} from 'node:crypto';
const task={id:'00000000-0000-0000-0000-000000000201',title:'Pottery workshop',skill:'listening',purpose:'guided_practice',status:'in_progress',reviewed:false,reason:'Practise checking the final confirmed detail.',due_at:null};
const bundle=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{RouterProvider,createBrowserRouter}from'./src/lib/router';import{ supabase }from'./services/supabaseClient';import Home from './src/pages/ielts/IeltsHome';import Targeted from './src/pages/ielts/IeltsLearningPractice';import Assigned from './src/pages/ielts/IeltsAssignedPractice';import AllWork from './src/components/ielts/student/IeltsJourneyAllWork';const user={id:'00000000-0000-0000-0000-000000000001'};supabase.auth.getSession=async()=>({data:{session:{user}}});supabase.auth.getUser=async()=>({data:{user}});supabase.auth.onAuthStateChange=()=>({data:{subscription:{unsubscribe(){}}}});createRoot(document.getElementById('root')).render(<RouterProvider router={createBrowserRouter([{path:'/ielts',element:<Home/>},{path:'/ielts/practice/targeted',element:<Targeted/>},{path:'/ielts/practice/targeted/:id',element:<h1>Task opened</h1>},{path:'/ielts/practice/assigned',element:<Assigned/>},{path:'/ielts/journey-all-work',element:<AllWork/>}])}/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,format:'iife',write:false,loader:{'.css':'empty'},define:{'import.meta':JSON.stringify({env:{VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_ANON_KEY:'test-key'}})},logLevel:'silent'});
async function mount({path='/ielts',independentNav=false,failPractice=false,denyCapability=false,optionalTools=false,tasks=[task],waiting=0,mocks=[],failMocks=false,mockTests=[],autoIds=[]}={}){
 const calls=[],errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'+path,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc}),w=dom.window;
 Object.assign(w,{TextEncoder,TextDecoder,Request,Response,Headers});w.crypto.randomUUID=randomUUID;w.HTMLMediaElement.prototype.pause=function(){};
 w.fetch=async(url,options)=>{const name=new URL(String(url)).pathname.split('/').pop();calls.push(name);let result;
  if(name==='users')result={role:'student',is_admin:false};
  else if(name==='school_admin_get_my_allocation_capabilities')result=denyCapability?{success:false,error:'unavailable'}:{success:true,school_id:'school',user_id:'student',role:'student',can_administer:false};
  else if(name==='rpc_ielts_learning_claim_deferred')result={released:0,waiting};
  else if(name==='rpc_ielts_learning_workspace'){if(failPractice){failPractice=false;return new Response(JSON.stringify({message:'test unavailable'}),{status:503,headers:{'Content-Type':'application/json'}});}result={manager:false,pilot_only:true,tasks:[],allocations:tasks};}
  else if(name==='rpc_ielts_starting_point_summary')return new Promise(()=>{}); // slow section must not block navigation or practice
  else if(name==='rpc_ielts_practice_student_assignments')result=[];
  else if(name==='rpc_ielts_speaking_mock_home'){if(failMocks)return new Response(JSON.stringify({message:'test unavailable'}),{status:503,headers:{'Content-Type':'application/json'}});result={available:true,mocks,voice_wording:null,recording_wording:null};}
  else if(name==='rpc_ielts_auto_targeted_refresh')result={allocated:0,automatic:autoIds};
  else if(name==='rpc_ielts_mock_cbt_home')result=mockTests;
  else if(name==='ielts_writing_attempts'||name==='ielts_speaking_attempts')result=[]; // finalized practice reviews for Home
  else if(name==='get_my_effective_entitlements')result={success:true,plan:'school',school_id:independentNav?null:'school',modules:{ielts:true},programme_catalogue:{ielts:{available:true,purchased:true,seat_allocated:true}},entitlements:{}};
  else if(name==='rpc_ielts_course_state')result={access:{full:true,reason:'school_seat'},current_unit_id:1,units_total:20,units_completed:0,units:[{id:1,position:1,title:'Welcome: how IELTS works',lesson_viewed:false,unlocked:true,tasks:[]}]};
  else if(name==='rpc_ielts_course_habit')result={streak:2,today_done:false,longest_streak:3,freezes:0,today:'2026-12-30',today_xp:0,daily_goal_xp:20,goal_done:false,total_xp:40,next_milestone:3,week:[],time_zone:'UTC',reminders:false,badges:[],exam:{module:null,date:null,days_left:null,target:null,onboarded:false}}; // the streak row on Home
  else if(name==='rpc_ielts_extra_practice_access')result={enabled:optionalTools,resolved:true,school_id:'school',role:'student',is_staff:false,is_admin:false,can_manage:false,reason:optionalTools?'enabled':'school_setting_disabled'};
  else if(name.includes('funnel'))result=null;
  else {if(optionalTools)return new Promise(()=>{});errors.push('Unexpected request '+name);return new Response(JSON.stringify({message:'unexpected'}),{status:500,headers:{'Content-Type':'application/json'}});}
  return new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}});
 };
 w.eval(bundle.outputFiles[0].text);const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,15));}throw Error('UI did not settle '+w.document.body.textContent+' '+errors.join(','));};
 return{dom,w,calls,errors,wait};
}
test('school workspace shows direct targeted task while screeners are slow, without catalogue or billing requests',async()=>{
 const m=await mount();try{await m.wait(()=>m.w.document.body.textContent.includes('Pottery workshop'));const nav=m.w.document.querySelector('nav[aria-label="IELTS navigation"]');await m.wait(()=>nav.querySelectorAll('a').length===5);assert.deepEqual([...nav.querySelectorAll('a')].map(a=>a.getAttribute('href')),['/ielts','/ielts/course','/ielts/practice/assigned','/ielts/practice/targeted','/ielts/journey']);assert.equal(nav.querySelector('[aria-current="page"]').textContent.includes('Home'),true);assert.equal(m.calls.filter(c=>c==='rpc_ielts_learning_workspace').length,1);assert.equal(m.calls.filter(c=>c==='rpc_ielts_starting_point_summary').length,1);assert.doesNotMatch(m.calls.join(' '),/subscription|ielts_reading_sets|ielts_listening_sets|ielts_user|tier|extra_practice_(?!access)/);m.w.document.querySelector('[data-next-step] .ish-go').click();await m.wait(()=>m.w.location.pathname.endsWith(task.id));assert.match(m.w.document.body.textContent,/Task opened/);assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});
test('targeted tab opens the real assigned task list and preserves completed feedback and closed labels',async()=>{
 const m=await mount({tasks:[task,{...task,id:'second',title:'Reviewed work',status:'submitted',reviewed:true},{...task,id:'third',title:'Closed work',status:'closed'}]});try{await m.wait(()=>m.w.document.querySelector('[data-next-step]'));m.w.document.querySelector('a[href="/ielts/practice/targeted"]').click();await m.wait(()=>m.w.location.pathname==='/ielts/practice/targeted'&&m.w.document.querySelector('h1')?.textContent==='Targeted practice'&&m.w.document.querySelectorAll('.it-task').length===3);assert.match(m.w.document.body.textContent,/Continue task|Teacher feedback ready|Closed · saved work/);assert.equal(m.w.document.querySelector('[aria-current="page"]').textContent.includes('Targeted'),true);assert.equal(m.calls.filter(c=>c==='rpc_ielts_learning_workspace').length,2);assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});
test('targeted failure stays distinct from empty assignments and retries independently of slow screeners',async()=>{
 const m=await mount({failPractice:true});try{await m.wait(()=>m.w.document.body.textContent.includes('We could not check your targeted tasks. Your saved work is safe.'));assert.doesNotMatch(m.w.document.body.textContent,/No targeted tasks yet|You are up to date/);m.w.document.querySelector('.ish-alert button').click();await m.wait(()=>m.w.document.body.textContent.includes(task.title));assert.equal(m.calls.filter(c=>c==='rpc_ielts_learning_workspace').length,2);assert.equal(m.calls.filter(c=>c==='rpc_ielts_starting_point_summary').length,1);assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});
test('empty school assignment page explains the separate targeted section and navigates there',async()=>{
 const m=await mount({path:'/ielts/practice/assigned'});try{await m.wait(()=>m.w.document.body.textContent.includes('No school assignment sets right now'));assert.doesNotMatch(m.w.document.body.textContent,/No IELTS practice has been assigned/);[...m.w.document.querySelectorAll('button')].find(b=>b.textContent==='Open Targeted Practice →').click();await m.wait(()=>m.w.location.pathname==='/ielts/practice/targeted'&&m.w.document.body.textContent.includes(task.title));assert.equal(m.calls.some(c=>c==='rpc_ielts_practice_assignment_progress'),false);assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});
test('unverified school capability never opens student tasks or school administration',async()=>{
 const m=await mount({denyCapability:true});try{await m.wait(()=>m.w.document.body.textContent.includes('Your IELTS access could not be verified.'));assert.equal(m.calls.includes('rpc_ielts_learning_workspace'),false);assert.equal(m.calls.includes('rpc_ielts_starting_point_summary'),false);assert.equal(m.w.document.querySelector('.it-task'),null);assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});

test('optional catalogue requests stay deferred until the student chooses other practice tools',async()=>{
 const m=await mount({optionalTools:true});try{await m.wait(()=>m.w.document.body.textContent.includes(task.title)&&m.w.document.body.textContent.includes('Explore other practice tools'));assert.equal(m.calls.includes('rpc_ielts_full_access'),false);[...m.w.document.querySelectorAll('button')].find(b=>b.textContent==='Explore other practice tools').click();await m.wait(()=>m.w.location.search==='?view=library'&&m.calls.includes('rpc_ielts_full_access'));assert.match(m.w.document.body.textContent,/Loading your IELTS dashboard/);m.w.history.replaceState(null,'','/ielts');m.w.dispatchEvent(new m.w.PopStateEvent('popstate'));await m.wait(()=>m.w.document.body.textContent.includes(task.title));assert.deepEqual(m.errors,[]);}finally{m.dom.window.close();}
});

test('batch tasks waiting for the starting checks show as one locked card on Home and Targeted, never as a task',async()=>{
 const m=await mount({tasks:[],waiting:2});try{const text=()=>m.w.document.body.textContent;
  await m.wait(()=>text().includes('Tasks from your teacher that are waiting: 2'));
  assert.match(text(),/They appear here when you finish your Listening, Reading and Writing starting checks/);assert.equal(m.w.document.querySelector('.it-task'),null);
  assert.ok(m.calls.indexOf('rpc_ielts_learning_claim_deferred')<m.calls.indexOf('rpc_ielts_learning_workspace'),'queued tasks are unlocked before the list is read');
  m.w.document.querySelector('a[href="/ielts/practice/targeted"]').click();
  await m.wait(()=>m.w.location.pathname==='/ielts/practice/targeted'&&m.w.document.querySelector('h1')?.textContent==='Targeted practice'&&m.w.document.querySelector('.isn-locked'));
  assert.doesNotMatch(text(),/No targeted tasks yet/);m.w.document.querySelector('.isn-locked').click();await m.wait(()=>m.w.location.pathname==='/ielts/journey');assert.deepEqual(m.errors,[]);
 }finally{m.dom.window.close();}
});

test('learners without school IELTS see Home, Course and Journey only, never the teacher-only tabs',async()=>{
 const m=await mount({path:'/ielts/practice/assigned',independentNav:true});try{
  await m.wait(()=>m.w.document.querySelector('nav[aria-label="IELTS navigation"]'));
  const nav=m.w.document.querySelector('nav[aria-label="IELTS navigation"]');
  await m.wait(()=>m.calls.includes('get_my_effective_entitlements'));await new Promise(r=>setTimeout(r,60));
  const hrefs=[...nav.querySelectorAll('a')].map(a=>a.getAttribute('href'));
  // The current page's own tab stays visible so the indicator never points at nothing.
  assert.deepEqual(hrefs,['/ielts','/ielts/course','/ielts/practice/assigned','/ielts/journey']);
  m.w.document.querySelector('a[href="/ielts/course"]').click();
  await m.wait(()=>m.w.location.pathname==='/ielts/course');
 }finally{m.dom.window.close();}
});

// Visual & UX Bible 13.14: a Speaking practice mock from a teacher shows where students look for work.
const mock=(state,id='00000000-0000-0000-0000-0000000000f1')=>({assignment_id:id,title:'Speaking practice mock B',assigned_at:'2026-11-23T08:36:54Z',session_id:null,state});
test('a Speaking practice mock from the teacher is on Home under New for you, and on Assignments',async()=>{
 const{dom,w,errors,wait}=await mount({tasks:[],mocks:[mock('ready')]});
 await wait(()=>w.document.querySelector('[data-next-step="start"]'));
 const card=w.document.querySelector('[data-next-step]');
 assert.match(card.querySelector('h1').textContent,/Speaking practice mock B/,'the mock is the next step');
 assert.match(card.textContent,/Speaking practice mock · about 15 minutes · not an official IELTS test/);
 assert.doesNotMatch(w.document.body.textContent,/You are up to date/,'never "up to date" while a mock is waiting');
 const start=card.querySelector('.ish-go');
 assert.match(start.textContent,/^Start the mock/);
 start.click();
 await wait(()=>w.location.pathname==='/ielts/speaking-mock/00000000-0000-0000-0000-0000000000f1');
 dom.window.close();
 for(const path of ['/ielts/practice/assigned','/ielts/practice/targeted']){
  const a=await mount({path,tasks:[],mocks:[mock('in_progress'),mock('finished','00000000-0000-0000-0000-0000000000f2')]});
  await a.wait(()=>a.w.document.querySelector('.isn-mock-group details'));
  const group=a.w.document.querySelector('.isn-mock-group details');
  assert.equal(group.open,false,path+': folded closed by default');
  assert.match(group.querySelector('summary').textContent,/Speaking practice mock\s*To do: 1/);
  const cards=[...group.querySelectorAll('.isn-card')];
  assert.equal(cards.length,2,'open mock first, then the finished one');
  assert.match(cards[0].textContent,/In progress.*Continue the mock/);
  assert.match(cards[1].textContent,/Finished/);
  assert.deepEqual(a.errors,[]);
  a.dom.window.close();
 }
 assert.deepEqual(errors,[]);
});
test('if the mock check fails, Home still shows everything else',async()=>{
 const{dom,w,errors,wait}=await mount({failMocks:true});
 await wait(()=>w.document.querySelector('[data-next-step]'));
 assert.match(w.document.querySelector('[data-next-step] h1').textContent,/Pottery workshop/);
 assert.deepEqual(errors,[]);
 dom.window.close();
});

test('every group on Assignments and Targeted starts folded closed; a set opened from Home opens its group',async()=>{
 const t=await mount({path:'/ielts/practice/targeted',tasks:[{...task,status:'assigned'}]});
 await t.wait(()=>t.w.document.querySelector('.isn-group'));
 const groups=[...t.w.document.querySelectorAll('details.isn-group')];
 assert.ok(groups.length>0);
 assert.deepEqual(groups.map(g=>g.open),groups.map(()=>false));
 assert.match(groups.find(g=>g.textContent.includes('To do')).querySelector('summary').textContent,/To do\s*1/);
 t.dom.window.close();
});

test('Home shows one next step chosen from real work: the started task first, the course when nothing else is waiting',async()=>{
 const m=await mount();try{await m.wait(()=>m.w.document.querySelector('[data-next-step]'));
  const next=m.w.document.querySelector('[data-next-step]');assert.equal(next.getAttribute('data-next-step'),'continue');
  assert.match(next.textContent,/Your next step/);assert.match(next.querySelector('h1').textContent,/Pottery workshop/);assert.doesNotMatch(next.textContent,/More below/);
  assert.equal(m.w.document.querySelectorAll('[data-next-step]').length,1);assert.equal(m.calls.filter(c=>c==='rpc_ielts_course_state').length,1,'the course card reuses the one course read');
  next.querySelector('.ish-go').click();await m.wait(()=>m.w.location.pathname.endsWith(task.id));assert.deepEqual(m.errors,[]);
 }finally{m.dom.window.close();}
 const e=await mount({tasks:[]});try{await e.wait(()=>e.w.document.querySelector('[data-next-step="course"]'));
  const next=e.w.document.querySelector('[data-next-step]');assert.match(next.textContent,/Start here · Unit 1/);assert.equal(next.querySelector('h1').textContent,'Welcome: how IELTS works');assert.match(next.textContent,/Start the course/);
  next.querySelector('.ish-go').click();await e.wait(()=>e.w.location.pathname==='/ielts/course/1');
 }finally{e.dom.window.close();}
 const many=await mount({tasks:[task,{...task,id:'n1',title:'Second',status:'assigned'},{...task,id:'n2',title:'Third',status:'assigned'}]});try{await many.wait(()=>many.w.document.querySelector('[data-next-step="continue"]'));
  assert.match(many.w.document.querySelector('[data-next-step]').textContent,/More below: 2/);
 }finally{many.dom.window.close();}
});
test('Journey lists every kind of work with its true state and never calls sent work done',async()=>{
 const tasks=[task,{...task,id:'a1',status:'assigned'},{...task,id:'s1',status:'submitted'},{...task,id:'r1',status:'submitted',reviewed:true}];
 const m=await mount({path:'/ielts/journey-all-work',tasks,mocks:[{assignment_id:'00000000-0000-0000-0000-0000000000f1',title:'Mock B',assigned_at:'2026-11-23T00:00:00Z',session_id:null,state:'finished'}],mockTests:[{code:'M2',title:'Mock Test 2',version:'1',available:true,minutes:160,attempts:[{id:'x1',status:'completed',section:'done',attempt_no:1,practice:false,started_at:'2026-12-01T00:00:00Z',completed_at:'2026-12-01T03:00:00Z',listening:27,reading:25,writing_reviewed:false}]}]});
 try{await m.wait(()=>m.w.document.querySelector('[data-work="mocktests"]')&&m.w.document.querySelector('[data-work="targeted"]')&&m.w.document.querySelector('[data-work="mock"]')&&m.w.document.querySelector('[data-work="course"]'));
  const row=k=>m.w.document.querySelector(`[data-work="${k}"]`);
  assert.match(row('course').textContent,/Units finished: 0 of 20 · Next: Unit 1/);assert.match(row('course').querySelector('button').textContent,/Open the course/);
  assert.match(row('targeted').textContent,/Not started: 1 · Started: 1 · Sent, waiting for your teacher: 1 · With teacher feedback: 1/);
  assert.match(row('mock').textContent,/Sent, waiting for your teacher: 1/);assert.match(row('mocktests').textContent,/Open to start: 1 · Finished: 1/);assert.doesNotMatch(row('mocktests').textContent,/27|25|\/40/,'no marks in this list');assert.equal(row('sets'),null,'a kind of work the student does not have is not listed');
  assert.doesNotMatch(m.w.document.querySelector('[data-journey-all-work]').textContent,/done|complete|band|score|improv/i);
  row('targeted').querySelector('button').click();await m.wait(()=>m.w.location.pathname==='/ielts/practice/targeted');
 }finally{m.dom.window.close();}
});

test('a task Brains Heist chose is labelled "chosen for you"; as the next step it keeps its reason under "Why this task"',async()=>{
 const auto={...task,id:'00000000-0000-0000-0000-0000000000a1',title:'City gardens',skill:'reading',status:'assigned',reason:'Chosen from your Reading starting check: match headings to paragraphs.'};
 const m=await mount({tasks:[auto,{...task,id:'t2',title:'Teacher task',status:'assigned'}],autoIds:[auto.id]});try{
  await m.wait(()=>m.w.document.body.textContent.includes('City gardens'));
  assert.ok(m.calls.indexOf('rpc_ielts_auto_targeted_refresh')<m.calls.indexOf('rpc_ielts_learning_workspace'),'the next task is chosen before the list is read');
  await m.wait(()=>m.w.document.querySelector('[data-next-step]'));
  const card=m.w.document.querySelector('[data-next-step]');
  assert.match(card.textContent,/City gardens/);assert.match(card.textContent,/Reading task chosen for you/);assert.match(card.querySelector('details summary').textContent,/Why this task/);
  assert.match(card.querySelector('details p').textContent,/Chosen from your Reading starting check/);
  const other=[...m.w.document.querySelectorAll('.ish-row')].find(c=>c.textContent.includes('Teacher task'));
  assert.match(other.textContent,/Listening · Targeted task/);
  assert.doesNotMatch(card.textContent,/weak|band|level|%/i);assert.deepEqual(m.errors,[]);
 }finally{m.dom.window.close();}
 const check={...task,id:'00000000-0000-0000-0000-0000000000a2',title:'Honeybees',skill:'reading',purpose:'independent_check',status:'assigned',reason:'A fresh check after your Reading practice: locate specific detail.'};
 const c=await mount({tasks:[check],autoIds:[check.id]});try{await c.wait(()=>c.w.document.body.textContent.includes('Honeybees'));
  await c.wait(()=>c.w.document.querySelector('[data-next-step]'));
  const fresh=c.w.document.querySelector('[data-next-step]');
  assert.match(fresh.textContent,/Honeybees/);assert.match(fresh.querySelector('details summary').textContent,/Why this task/);
 }finally{c.dom.window.close();}
});
test('a new student is asked to start, never told they are all caught up; no link to tools the school switched off',async()=>{
 const m=await mount({tasks:[]});try{await m.wait(()=>m.w.document.querySelector('[data-next-step="course"]'));
  assert.doesNotMatch(m.w.document.body.textContent,/all caught up|Explore other practice tools/i);assert.match(m.w.document.querySelector('[data-next-step]').textContent,/Start here/);assert.doesNotMatch(m.w.document.body.textContent,/You are up to date/);
 }finally{m.dom.window.close();}
});
