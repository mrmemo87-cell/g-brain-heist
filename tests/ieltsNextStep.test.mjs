// The one next step on IELTS Home (Diagnostic Bible 15B.1) and the "All your work" record on Journey (UX Bible 6.3).
import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';
const out=await build({stdin:{contents:`export{pickIeltsNextStep}from'./src/components/ielts/student/ieltsNextStep';`,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',write:false,loader:{'.css':'empty'},define:{'import.meta':JSON.stringify({env:{VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_ANON_KEY:'test-key'}})},logLevel:'silent'});
const {pickIeltsNextStep}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const none={goingMocks:[],goingTasks:[],goingSets:[],targetedFeedback:[],practiceFeedback:[],newMocks:[],newSets:[],newTasks:[],openCheck:null,lockedByChecks:0,course:null,waitingReview:0};
const task=(o={})=>({id:'t1',title:'Pottery workshop',skill:'listening',purpose:'guided_practice',status:'assigned',reviewed:false,reason:'',due_at:null,student_name:'',...o});
const set=(o={})=>({id:'s1',title:'Week 3 set',status:'open',student_status:'assigned',due_at:null,...o});
const course={access:{full:true,reason:'school_seat'},current_unit_id:2,units_total:20,units_completed:1,units:[{id:2,position:2,title:'Skimming',lesson_viewed:false,unlocked:true,tasks:[]}]};

test('started work comes before feedback, feedback before new work, new work before checks and the course',()=>{
 const all={...none,goingTasks:[task({id:'g',status:'in_progress'})],targetedFeedback:[task({id:'f',reviewed:true,status:'submitted'})],newTasks:[task({id:'n'})],openCheck:{skill:'reading',route:'/ielts/reading-screener'},course};
 assert.deepEqual([pickIeltsNextStep(all).kind,pickIeltsNextStep(all).to],['continue','/ielts/practice/targeted/g']);
 const noGoing={...all,goingTasks:[]};assert.deepEqual([pickIeltsNextStep(noGoing).kind,pickIeltsNextStep(noGoing).to],['feedback','/ielts/practice/targeted/f']);
 const noFeedback={...noGoing,targetedFeedback:[]};assert.deepEqual([pickIeltsNextStep(noFeedback).kind,pickIeltsNextStep(noFeedback).to],['start','/ielts/practice/targeted/n']);
 const noNew={...noFeedback,newTasks:[]};assert.deepEqual([pickIeltsNextStep(noNew).kind,pickIeltsNextStep(noNew).to],['checks','/ielts/reading-screener']);
 const noCheck={...noNew,openCheck:null};assert.deepEqual([pickIeltsNextStep(noCheck).kind,pickIeltsNextStep(noCheck).to],['course','/ielts/course/2']);
});
test('a started Speaking mock is first; among new work the soonest due date wins, then the mock',()=>{
 assert.equal(pickIeltsNextStep({...none,goingMocks:[{assignment_id:'m',title:'Mock B'}],goingTasks:[task({status:'in_progress'})]}).to,'/ielts/speaking-mock/m');
 const due=pickIeltsNextStep({...none,newMocks:[{assignment_id:'m',title:'Mock B'}],newSets:[set({due_at:'2030-01-09T00:00:00Z'})],newTasks:[task({id:'soon',due_at:'2030-01-02T00:00:00Z'})]});
 assert.equal(due.to,'/ielts/practice/targeted/soon');
 assert.equal(pickIeltsNextStep({...none,newMocks:[{assignment_id:'m',title:'Mock B'}],newSets:[set()],newTasks:[task()]}).to,'/ielts/speaking-mock/m');
 assert.equal(pickIeltsNextStep({...none,newSets:[set({id:'a b'})]}).to,'/ielts/practice/assigned?assignment=a%20b');
});
test('reviewed practice opens its own review page; locked teacher tasks are named with the check',()=>{
 assert.equal(pickIeltsNextStep({...none,practiceFeedback:[{id:'w1',skill:'writing',title:'Task 2 essay'}]}).to,'/ielts/review-result/writing/w1');
 const c=pickIeltsNextStep({...none,openCheck:{skill:'listening',route:'/ielts/listening-screener'},lockedByChecks:2});
 assert.match(c.detail,/2 tasks from your teacher open when your starting checks are done/);
});
test('with nothing to do it says so honestly: waiting for the teacher, or up to date; a locked course unit is never offered',()=>{
 const w=pickIeltsNextStep({...none,waitingReview:3});assert.equal(w.kind,'waiting');assert.match(w.title,/3 pieces of work/);assert.equal(w.to,'/ielts/journey');
 assert.equal(pickIeltsNextStep(none).kind,'done');
 const locked={...course,units:[{...course.units[0],unlocked:false}]};assert.equal(pickIeltsNextStep({...none,course:locked}).kind,'done');
});
test('no step promises a mark, a band or improvement',()=>{
 const steps=[{...none,goingTasks:[task({status:'in_progress'})]},{...none,newTasks:[task()]},{...none,course},{...none,waitingReview:1},none,{...none,openCheck:{skill:'writing',route:'/ielts/writing-screener'}}].map(pickIeltsNextStep);
 for(const s of steps)assert.doesNotMatch([s.eyebrow,s.title,s.detail,s.label].join(' '),/band|score|improv|level|ready for/i);
});

// "Back" from a practice task returns to where it was opened from (owner report 2026-12-15: wrong buttons).
const exitOut=await build({stdin:{contents:`export{ieltsPracticeExit}from'./src/pages/ielts/ieltsPracticeExit';`,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',write:false,define:{'import.meta':JSON.stringify({env:{VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_ANON_KEY:'test-key'}})},logLevel:'silent'});
const {ieltsPracticeExit}=await import('data:text/javascript;base64,'+Buffer.from(exitOut.outputFiles[0].text).toString('base64'));
test('a task opened from an assignment goes back to that assignment, from a course unit to the unit, otherwise Home',async()=>{
 assert.deepEqual(ieltsPracticeExit(null,'a b'),{route:'/ielts/practice/assigned?assignment=a%20b',label:'Back to assignment'});
 assert.deepEqual(ieltsPracticeExit(4,'set'),{route:'/ielts/course/4',label:'Back to unit'});
 assert.deepEqual(ieltsPracticeExit(null,null),{route:'/ielts',label:null});
 const {readFileSync}=await import('node:fs');
 for(const page of ['ReadingPractice','ListeningPractice','WritingPractice','SpeakingPractice'])assert.match(readFileSync(`src/pages/ielts/${page}.tsx`,'utf8'),/ieltsPracticeExit\(courseUnitId, assignmentId\)/,page+' uses the shared exit');
});
