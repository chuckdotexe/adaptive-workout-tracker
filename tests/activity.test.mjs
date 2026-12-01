import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {empty,start,record,recordOptionalTreadmill,validate} from '../lib/workout.mjs';
import {makeSubmission,seedPlan,validateQueue} from '../lib/online-workflow.mjs';
import {sheetRows} from '../lib/processing.mjs';
import {GitHubStore} from '../lib/github-store.mjs';
import {GitHubFixture} from './helpers/github-fixture.mjs';
import {isBodyweight,roundSpeed,formatSpeed} from '../lib/activity.mjs';
const program=JSON.parse(fs.readFileSync(new URL('../data/ironledger-program.json',import.meta.url)));
const exercises=program.filter(e=>e.week===1&&e.day===5),cardio=exercises.at(-1);
function partial(){let state=start(empty(),1,5,'cardio-test','2026-10-22');state.sessions[0].skipped=Object.fromEntries(exercises.slice(0,-1).map(e=>[e.id,'Machine unavailable']));return state;}
const measurement={id:'walk',kind:'cardio',durationMinutes:10,speedMph:2.7,inclinePercent:10,reps:0,weight:null,rir:null,notes:'Actual walk'};
test('cardio and explicit omissions survive recovery and export as duration without strength values',()=>{
 const state=record(partial(),cardio,measurement);validate(JSON.parse(JSON.stringify(state)));
 const session=makeSubmission(state.sessions[0],exercises,seedPlan(program));
 validateQueue({version:1,sessions:[session]},program);
 const rows=sheetRows(session);assert.equal(rows.length,1);assert.equal(rows[0][1],'Cardio');assert.equal(rows[0][11],10);assert.equal(rows[0][6],'');assert.equal(rows[0][7],'');assert.equal(rows[0][10],'');assert.equal(rows[0][19],'');assert.match(rows[0][17],/2.7 mph.*10%/);
 assert.equal(Object.keys(session.skipped).length,6);
});
test('bonus treadmill remains separate from a day with prescribed cardio',()=>{
 let state=record(partial(),cardio,measurement);
 state=recordOptionalTreadmill(state,{id:'bonus-cardio-day',durationMinutes:15,speedMph:2.6,inclinePercent:11});
 const session=makeSubmission(state.sessions[0],exercises,seedPlan(program));
 const rows=sheetRows(session);
 assert.equal(rows.length,2);
 assert.equal(rows[0][3],cardio.name);
 assert.equal(rows[1][3],'Optional Treadmill Walk');
 assert.equal(rows[0][12],'');
 assert.equal(rows[1][11],15);
 assert.equal(rows[1][12],0.65);
 assert.equal(rows[1][13],'mi');
});
test('duration is required; unacknowledged missing sets and forged skips are rejected',()=>{
 assert.throws(()=>record(partial(),cardio,{...measurement,durationMinutes:0}),/duration/);
 const state=record(partial(),cardio,measurement);delete state.sessions[0].skipped[exercises[0].id];
 assert.throws(()=>makeSubmission(state.sessions[0],exercises,seedPlan(program)),/Hack Squat/);
 state.sessions[0].skipped={[exercises[0].id]:'Invented reason'};assert.throws(()=>validate(state),/Invalid/);
});
test('temporary failure while reading Git retries the whole submission without duplicate writes',async()=>{
 const fixture=new GitHubFixture(program);let first=true;
 const store=new GitHubStore({token:'test',fetchImpl:async(...args)=>{if(first){first=false;throw new TypeError('Offline');}return fixture.fetch(...args);}});
 const state=record(partial(),cardio,measurement),session=makeSubmission(state.sessions[0],exercises,seedPlan(program));
 await store.submit(session,program);await store.submit(session,program);
 assert.equal(fixture.files['completed.json'].sessions.length,1);
});

test('bodyweight exercises use JSON load semantics rather than a hard-coded exercise name',()=>{
 const ex=program.find(e=>e.weightText==='Bodyweight');
 assert.ok(ex,'Expected a bodyweight exercise defined by JSON metadata');
 assert.equal(isBodyweight(ex),true);
 assert.equal(isBodyweight({...ex,name:'Renamed Supported Ab Exercise'}),true);
 assert.equal(isBodyweight({...ex,name:'Kneeling Cable Crunch',weightText:''}),false);
 const state=record(start(empty(),1,3,'bodyweight-test','2026-10-23'),ex,{id:'raise',weight:50,reps:12,rir:2});
 validate(JSON.parse(JSON.stringify(state)));
 const set=state.sessions[0].sets[0];assert.equal(set.weight,null);assert.equal(set.bodyweight,true);assert.equal(set.unit,'');
 const row=sheetRows({id:'bodyweight-test',date:'2026-10-23',week:1,day:3,sets:[set],prescriptions:[{exerciseId:ex.id,name:ex.name,loadSemantics:set.loadSemantics}]})[0];
 assert.equal(row[6],12);assert.equal(row[7],'');assert.equal(row[8],'');assert.equal(row[9],'');assert.match(row[17],/Bodyweight/);assert.equal(row[19],2);
});

test('treadmill speed rounds floating point artifacts to tenths',()=>{assert.equal(roundSpeed(2.6+0.1+0.1+0.1+0.1),3);assert.equal(formatSpeed(3.0000000000000004),'3.0');assert.equal(formatSpeed(2.7),'2.7');assert.equal(roundSpeed(null),null);});
