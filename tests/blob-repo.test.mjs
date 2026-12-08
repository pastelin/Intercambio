import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {blobRepo} from '../lib/blob-repo.mjs';
import {execute} from '../lib/game.mjs';
function mockStore(){
 const data=new Map();
 return {data,async get(key,opts){assert.equal(opts.consistency,'strong');return data.has(key)?structuredClone(data.get(key)):null;},async setJSON(key,payload,opts){assert.equal(opts.onlyIfNew,true);if(data.has(key))return {modified:false};data.set(key,structuredClone(payload));return {modified:true};}};
}
const token=()=>randomBytes(32).toString('hex');
test('empty store, create-only versions, persistence across independent adapters',async()=>{
 const store=mockStore();const repo=blobRepo(store);assert.deepEqual(await repo.read(),{version:0,payload:{}});
 for(let i=0;i<100;i++){assert.equal(await repo.write(i,{i}),true);assert.equal(await repo.write(i,{i:-1}),false);assert.deepEqual(await blobRepo(store).read(),{version:i+1,payload:{i}});}
 assert.equal(store.data.size,100);
});
test('independent writers cannot both claim one version',async()=>{
 const store=mockStore();const results=await Promise.all(Array.from({length:30},(_,i)=>blobRepo(store).write(0,{i})));
 assert.equal(results.filter(Boolean).length,1);assert.equal((await blobRepo(store).read()).version,1);
});
test('two devices accepting the same name via separate blob adapters',async()=>{
 const store=mockStore(), admin=token(), t1=token(),t2=token();
 const call=(input)=>execute(blobRepo(store),input);
 const s=await call({action:'setup',token:admin,password:'prueba-123',names:['Ana','Luis','Marta','Pablo']});
 const [a,b,c]=s.people;
 const spin=async(t,giver)=>{for(let i=0;i<400;i++){const r=await call({action:'spin',round:s.round,token:t,giver:giver.id});if(r.spin.target===c.id)return r.spin.ticket;}throw Error('No matching spin');};
 const [x,y]=await Promise.all([spin(t1,a),spin(t2,b)]);
 const results=await Promise.allSettled([call({action:'accept',round:s.round,token:t1,ticket:x}),call({action:'accept',round:s.round,token:t2,ticket:y})]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const end=await call({action:'state',token:admin});assert.equal(end.active.length,3);assert.equal(end.completed.length,1);
 const reset=await call({action:'reset',token:admin,round:s.round,password:'prueba-123'});assert.equal(reset.active.length,4);assert.notEqual(reset.round,s.round);
 assert.equal((await call({action:'state',token:t1})).mine.length,0);
});
