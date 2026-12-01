import test from 'node:test';
import assert from 'node:assert/strict';
import {GitHubStore} from '../lib/github-store.mjs';
import {historyName,setExerciseRegistry} from '../lib/session-details.mjs';
import {GitHubFixture} from './helpers/github-fixture.mjs';
import fs from 'node:fs';
test('snapshot loads registry from same commit and replaces aliases on refresh',async()=>{
 const program=JSON.parse(fs.readFileSync(new URL('../data/ironledger-program.json',import.meta.url)));
 const fixture=new GitHubFixture(program);
 const store=new GitHubStore({fetchImpl:fixture.fetch});
 fixture.files['data/exercise-registry.json']={exercises:[{name:'Canonical',aliases:['Old']}]};
 const first=await store.snapshot();assert.equal(first.registry.exercises[0].name,'Canonical');assert.equal(historyName('Old'),'Canonical');
 fixture.files['data/exercise-registry.json']={exercises:[{name:'New',aliases:['Old']}]};
 await store.snapshot();assert.equal(historyName('Old'),'New');
 setExerciseRegistry({exercises:[]});
});

test('production registry has unambiguous aliases and covers every active prescription',()=>{
 const registry=JSON.parse(fs.readFileSync(new URL('../data/exercise-registry.json',import.meta.url)));
 const pointer=JSON.parse(fs.readFileSync(new URL('../data/current-program.json',import.meta.url)));
 const program=JSON.parse(fs.readFileSync(new URL('../'+pointer.programPath,import.meta.url)));
 assert.doesNotThrow(()=>setExerciseRegistry(registry));
 assert.equal(historyName('Straight-Bar Cable Triceps Extension'),'Cable Triceps Pushdown — Bar');
 assert.equal(historyName('Seated Row (Cable)'),'Seated Cable Row');
 for(const row of program)assert.ok(registry.exercises.some(e=>e.id===row.registryId));
 setExerciseRegistry({exercises:[]});
});
