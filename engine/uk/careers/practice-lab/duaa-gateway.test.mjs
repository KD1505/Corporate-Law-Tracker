import test from 'node:test';
import assert from 'node:assert/strict';
import {section45Status} from './duaa-gateway.mjs';
test('commencement and excluded authorities',()=>{
 const facts={date:'2026-12-04',authority:'other',registered:true,individualRequest:true,registeredScope:true,publicFunction:true,dataProtectionPermits:true,investigatoryPowersPermits:true};
 assert.equal(section45Status({...facts,date:'2026-12-03'}),'not-commenced');
 for(const authority of ['HMRC','WRA','Revenue Scotland']) assert.equal(section45Status({...facts,authority}),'excluded');
 assert.equal(section45Status(facts),'conditions-met-review-required');
 for(const key of ['registered','individualRequest','registeredScope','publicFunction','dataProtectionPermits','investigatoryPowersPermits']){
 assert.equal(section45Status({...facts,[key]:false}),'condition-failed');
 assert.equal(section45Status({...facts,[key]:null}),'unresolved');
 }
 assert.equal(section45Status({...facts,authority:null}),'unresolved');
 assert.equal(section45Status({...facts,date:'2026-02-30'}),'unresolved');
});
