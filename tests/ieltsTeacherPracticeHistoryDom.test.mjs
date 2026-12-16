import {JSDOM,VirtualConsole} from 'jsdom';
import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {build} from 'esbuild';
const define={'import.meta':JSON.stringify({env:{VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_ANON_KEY:'test-key'}})};
const bundles={};
for(const mode of ['desk','targeted','school']) bundles[mode]=(await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {RouterProvider,createBrowserRouter} from './src/lib/router';import Context from './components/school-admin/SchoolAdminContext';import Page from '${mode==='desk'?'./src/pages/ielts/IeltsTeacherPracticeDesk':mode==='targeted'?'./src/pages/ielts/IeltsLearningTeacher':'./components/school-admin/tabs/IeltsPracticeTab'}';(window.root=createRoot(document.getElementById('root'))).render(<RouterProvider router={createBrowserRouter([{path:"/",element:<Context.Provider value={{school:{id:'school'},classes:[{id:'class',class_name:'Class 9',student_count:2}],students:[],studentAssignments:{},addToast:()=>{}}}><Page schoolId="school" initialAssignmentId={window.initialAssignmentId} onOpenReviews={()=>{}} /></Context.Provider>}])}/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,format:'iife',write:false,loader:{'.css':'empty'},define,logLevel:'silent'})).outputFiles[0].text;
const usage={type:'targeted',id:'task',assigned_count:1,students_count:1,active_count:1,submitted_count:0,completed_count:0,shared_count:0,last_assigned_at:'2026-10-08',latest_assignment_id:'existing'};
async function mount(mode,{fail=false,purpose='guided_practice',prior=usage,assignments=[],initialAssignmentId,failAllocation=false,failDetail=false,batch=false}={}){
 const calls=[],errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window;w.initialAssignmentId=initialAssignmentId;Object.assign(w,{TextEncoder,TextDecoder,Request,Response,Headers});w.crypto.randomUUID=randomUUID;
 w.fetch=async(url,options)=>{const fn=String(url).split('/').pop(),args=options?.body?JSON.parse(options.body):{};calls.push({fn,args});let result;
 if(fn==='rpc_ielts_teacher_practice_history') {if(fail)return new Response(JSON.stringify({message:'unavailable'}),{status:503});result={rows:args.p_offset?[{row_id:'old',kind:'targeted',assignment_id:'old',student_name:'Student',title:'Earlier task',skill:'reading',status:'closed',assignment_status:'closed',feedback_status:'not_ready',assigned_at:'2026-09-01'}]:[{row_id:'one',kind:'targeted',assignment_id:'existing',student_name:'Gulzada',title:'Photography workshop',display_code:'L-001',skill:'listening',status:'submitted',assignment_status:'submitted',feedback_status:'shared',feedback_at:'2026-10-09',assigned_at:'2026-10-08'},{row_id:'two',kind:'school',assignment_id:'class-work',student_name:'Gulzada',class_name:'Class 9',title:'Reading task',assignment_title:'Weekly reading',skill:'reading',status:'completed',assignment_status:'assigned',feedback_status:'not_tracked',assigned_at:'2026-10-08'}],has_more:!args.p_offset};}
 else if(fn==='rpc_ielts_batches')result=batch?[{id:'batch',name:'IELTS · October 2026',revision:2,student_count:2,eligible_count:2}]:[];
 else if(fn==='rpc_ielts_batch_create_assignment')result={id:'created',batch_id:args.p_batch,batch_name:'IELTS · October 2026',title:args.p_title,status:'draft',items:[],item_count:1};
 else if(fn==='rpc_ielts_batch_allocate'){if(failAllocation&&calls.filter(c=>c.fn===fn).length===1)return new Response(JSON.stringify({message:'unavailable'}),{status:503});result={id:args.p_assignment,batch_id:'batch',batch_name:'IELTS · October 2026',title:'Recovered batch assignment',status:'assigned',item_count:1,items:[]};}
 else if(fn==='rpc_ielts_teacher_material_usage'||fn==='rpc_ielts_batch_material_usage'){if(fail)return new Response(JSON.stringify({message:'unavailable'}),{status:503});result=args.p_items.map(i=>({...prior,...i}));}
 else if(fn==='rpc_ielts_learning_workspace')result={manager:true,pilot_only:true,tasks:[{code:'task',pilot_student:'student',pilot_student_name:'Gulzada',title:'Task',display_code:'L-001',skill:'listening',purpose,approved:true,requires_review:false,questions:[],content:{},success_description:'Check the final detail.'}],allocations:[]};
 else if(fn==='rpc_ielts_programme_workspace')result={students:[{id:'student',name:'Gulzada',listening:{attempt_id:'source'}}]};
 else if(fn==='rpc_ielts_practice_list_assignments')result=assignments.filter(a=>args.p_status_filter==='archived'?a.status==='archived':a.status!=='archived');
 else if(fn==='rpc_ielts_practice_create_assignment')result={id:'created',class_id:args.p_class_id,title:args.p_title,status:'draft',items:[],item_count:1};
 else if(fn==='rpc_ielts_practice_assign_to_class'){if(failAllocation&&calls.filter(c=>c.fn===fn).length===1)return new Response(JSON.stringify({message:'unavailable'}),{status:503});result={id:args.p_assignment_id,class_id:args.p_class_id,title:'Recovered assignment',status:'assigned',item_count:1,items:[]};}
 else if(fn==='rpc_ielts_practice_content_catalog_with_provenance')result=[{content_type:'ielts_reading_set',content_id:'material',title:'Reading material',display_code:'R-003',skill:'reading'}];
 else if(fn==='rpc_ielts_practice_assignment_detail'){if(failDetail)return new Response(JSON.stringify({message:'unavailable'}),{status:503});result={assignment:{id:args.p_assignment_id,title:'Existing assignment',status:args.p_assignment_id==='archived-outside-list'?'archived':'assigned',items:[],item_count:1},students:[],items:[]};}
 else throw Error(fn);
 return new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}});
 };
 const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,15));}throw Error(w.document.body.textContent);};
 const button=l=>[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()===l);
 const change=(input,value)=>{const proto=input.tagName==='SELECT'?w.HTMLSelectElement.prototype:input.tagName==='TEXTAREA'?w.HTMLTextAreaElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(input,value);input.dispatchEvent(new w.Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));};
 w.eval(bundles[mode]);await wait(()=>mode==='desk'
   ? calls.some(c=>c.fn==='rpc_ielts_teacher_practice_history') && button('Refresh history')&&!button('Refresh history').disabled
   : mode==='targeted'
   ? button('Confirm and assign') && (fail?w.document.body.textContent.includes('Previous assignments could not'):w.document.body.textContent.includes(prior.active_count?'Already active':prior.shared_count?'Previously used':prior.submitted_count?'Previously submitted':'Previously assigned'))
   : button('New assignment'));

 return {dom,w,calls,errors,wait,button,change};
}
test('unified desk separates shared feedback from completed work, filters and paginates on the server',async()=>{
 const m=await mount('desk');try{
 assert.match(m.w.document.body.textContent,/L-001 · Photography workshop/);assert.match(m.w.document.body.textContent,/Feedback shared/);assert.match(m.w.document.body.textContent,/Check feedback in practice reviews/);
 assert.ok(m.button('Open saved assignment →'));
 m.button('Next').click();await m.wait(()=>m.w.document.body.textContent.includes('Earlier task'));assert.equal(m.calls.at(-1).args.p_offset,50);
 m.change(m.w.document.querySelector('input'),'L-001');m.button('Search').click();await m.wait(()=>m.calls.at(-1).args.p_search==='L-001');assert.equal(m.calls.at(-1).args.p_offset,0);
 assert.deepEqual(m.errors,[]);m.button('Open saved assignment →').click();assert.equal(m.w.location.pathname,'/ielts/practice/targeted/existing');
 }finally{m.w.root.unmount();m.dom.window.close();}
});
test('history failure is explicit and never says no assignments',async()=>{
 const m=await mount('desk',{fail:true});try{assert.match(m.w.document.body.textContent,/assignments are safe/);assert.doesNotMatch(m.w.document.body.textContent,/No assignments match/);assert.ok(m.button('Refresh history'));}finally{m.w.root.unmount();m.dom.window.close();}
});
test('school picker shows recipient-scoped use and requires an intentional repeat before creating',async()=>{
 const m=await mount('school');try{
 m.button('New assignment').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'));
 m.change(m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'),'class');m.change(m.w.document.querySelector('[data-testid="ielts-practice-title-input"]'),'Weekly practice');m.button('Continue').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]'));
 m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]').click();
 await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]')?.textContent.includes('Already active'));
 m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]').click();await m.wait(()=>m.w.document.body.textContent.includes('R-003 · Reading material')&&!m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]'));m.button('Continue').click();await m.wait(()=>m.w.document.body.textContent.includes('Previous use for students in this class'));
 const create=m.w.document.querySelector('[data-testid="ielts-practice-create-assignment"]');assert.equal(create.disabled,true);await m.wait(()=>m.w.document.querySelector('input[type=checkbox]'));
 const repeat=[...m.w.document.querySelectorAll('input[type=checkbox]')].find(c=>c.parentElement.textContent.includes('I checked existing work'));repeat.click();await m.wait(()=>!create.disabled);
 assert.equal(m.calls.filter(c=>c.fn==='rpc_ielts_teacher_material_usage').every(c=>c.args.p_class==='class'&&c.args.p_student===null),true);
 assert.equal(m.calls.some(c=>c.fn==='rpc_ielts_practice_create_assignment'),false);m.button('Previous step').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]'));m.button('Previous step').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'));m.change(m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'),'');m.button('Continue').click();await m.wait(()=>m.w.document.body.textContent.includes('Choose a class and add'));assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});


test('class allocation recovery reuses the saved identity, prevents rapid-click duplicates and survives reopening the overview',async()=>{
 const m=await mount('school',{failAllocation:true,prior:{...usage,assigned_count:0,active_count:0}});try{
 m.button('New assignment').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'));
 m.change(m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'),'class');m.change(m.w.document.querySelector('[data-testid="ielts-practice-title-input"]'),'Weekly practice');m.button('Continue').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]'));
 m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]'));m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]').click();await m.wait(()=>m.w.document.body.textContent.includes('R-003 · Reading material')&&!m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]'));m.button('Continue').click();await m.wait(()=>m.button('Confirm & assign to class')&&!m.button('Confirm & assign to class').disabled);
 const create=m.button('Confirm & assign to class');create.click();create.click();await m.wait(()=>m.button('Retry class allocation')&&!m.button('Retry class allocation').disabled);
 assert.equal(m.calls.filter(c=>c.fn==='rpc_ielts_practice_create_assignment').length,1);assert.match(m.w.document.body.textContent,/assignment was saved/);
 m.button('Back to assignments').click();await m.wait(()=>m.button('Allocate saved assignment'));m.button('Retry class allocation').click();await m.wait(()=>m.w.document.body.textContent.includes('Recovered assignment'));
 assert.equal(m.calls.filter(c=>c.fn==='rpc_ielts_practice_create_assignment').length,1);assert.deepEqual(m.calls.filter(c=>c.fn==='rpc_ielts_practice_assign_to_class').map(c=>c.args.p_assignment_id),['created','created']);assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});
test('history opens an exact assignment even outside the active list, and filters do not clear its detail',async()=>{
 const m=await mount('school',{initialAssignmentId:'archived-outside-list',assignments:[{id:'active',title:'Active assignment',status:'assigned',class_id:'class',items:[],item_count:1}]});try{
 await m.wait(()=>m.w.document.body.textContent.includes('Existing assignment'));assert.equal(m.calls.find(c=>c.fn==='rpc_ielts_practice_assignment_detail').args.p_assignment_id,'archived-outside-list');
 m.button('Archived').click();await m.wait(()=>m.w.document.body.textContent.includes('No archived IELTS'));assert.match(m.w.document.body.textContent,/Existing assignment/);assert.ok(m.button('Refresh progress'));assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});
test('list class filter is separate from creation recipients and detail errors can be retried',async()=>{
 const m=await mount('school',{failDetail:true,assignments:[{id:'one',title:'Class A assignment',status:'assigned',class_id:'class',item_count:1},{id:'two',title:'Other class assignment',status:'closed',class_id:'other',item_count:1}]});try{
 await m.wait(()=>m.w.document.body.textContent.includes('Other class assignment'));assert.equal(m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'),null);
 m.change(m.w.document.querySelector('select'),'class');await m.wait(()=>!m.w.document.body.textContent.includes('Other class assignment'));m.button('View progress').click();await m.wait(()=>m.w.document.querySelector('[role="alert"]'));assert.ok(m.button('Refresh progress'));assert.equal(m.calls.some(c=>c.fn==='rpc_ielts_practice_create_assignment'),false);assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});


test('practice history opens saved assignment context and browser Back restores history',async()=>{
 const m=await mount('desk');try{
 m.button('Open assignment progress →').click();await m.wait(()=>m.w.document.body.textContent.includes('Existing assignment'));assert.equal(new URL(m.w.location.href).searchParams.get('practice'),'school');assert.equal(new URL(m.w.location.href).searchParams.get('assignment'),'class-work');
 m.w.history.back();await m.wait(()=>m.w.document.body.textContent.includes('Every assignment, in one place'));assert.equal(m.w.location.search,'');m.w.history.forward();await m.wait(()=>m.w.document.body.textContent.includes('Existing assignment'));assert.equal(new URL(m.w.location.href).searchParams.get('assignment'),'class-work');assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});


test('batch assignments use the batch history and recover the same saved allocation without a class',async()=>{
 const m=await mount('school',{batch:true,failAllocation:true,prior:{...usage,assigned_count:0,active_count:0}});try{
 m.button('New assignment').click();await m.wait(()=>m.w.document.querySelector('option[value="batch:batch"]'));
 m.change(m.w.document.querySelector('[data-testid="ielts-practice-class-select"]'),'batch:batch');m.change(m.w.document.querySelector('[data-testid="ielts-practice-title-input"]'),'October practice');m.button('Continue').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]'));
 m.w.document.querySelector('[data-testid="ielts-practice-content-picker-0"]').click();await m.wait(()=>m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]'));m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]').click();await m.wait(()=>!m.w.document.querySelector('[data-testid="ielts-practice-content-option-ielts_reading_set-material"]'));m.button('Continue').click();await m.wait(()=>m.button('Confirm & assign to batch')&&!m.button('Confirm & assign to batch').disabled);
 m.button('Confirm & assign to batch').click();m.button('Confirm & assign to batch').click();await m.wait(()=>m.button('Retry batch allocation')&&!m.button('Retry batch allocation').disabled);m.button('Retry batch allocation').click();await m.wait(()=>m.w.document.body.textContent.includes('Recovered batch assignment'));
 const create=m.calls.filter(c=>c.fn==='rpc_ielts_batch_create_assignment');assert.equal(create.length,1);assert.equal(create[0].args.p_batch,'batch');assert.equal(create[0].args.p_revision,2);assert.match(create[0].args.p_request,/^[a-f0-9-]{36}$/);assert.equal(m.calls.some(c=>c.fn==='rpc_ielts_practice_create_assignment'||c.fn==='rpc_ielts_practice_assign_to_class'),false);assert.equal(m.calls.filter(c=>c.fn==='rpc_ielts_batch_allocate').length,2);assert.ok(m.calls.some(c=>c.fn==='rpc_ielts_batch_material_usage'&&c.args.p_batch==='batch'));assert.deepEqual(m.errors,[]);
 }finally{m.w.root.unmount();m.dom.window.close();}
});
