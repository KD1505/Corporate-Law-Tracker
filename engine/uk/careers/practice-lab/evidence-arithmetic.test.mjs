import test from 'node:test';
import assert from 'node:assert/strict';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
test('PL-02 baseline, uplift and contingency',()=>{
 const annual=12*10000, base=30000+3*annual;
 assert.equal(base,390000);
 const uplift=annual*(1.03+1.03**2-2);
 near(uplift,10908); near(base+uplift,400908); near(15000-uplift,4092);
 near(30*24*60*(1-.995),216); assert.equal(10000*.05,500);
});
test('PL-05 declared economic interests and activity ratios',()=>{
 near(.6*.8,.48); near(.6*.2,.12); near(.48+.12+.4,1);
 near(180000*12/2400000,.9); assert.equal(180000*.75,135000);
 near(72000/180000,.4);
});
test('PL-06 denominators, overlap and fee arithmetic',()=>{
 assert.equal(1200+10800,12000); assert.equal(96+144,240);
 near(150/10000*100,1.5); near(240/12000*100,2);
 near((96/1200)/(144/10800),6);
 near(90/600,.15); near(200/800,.25);
 assert.equal(105*12+30,1290); assert.equal(1290-1200,90);
 assert.equal(12+9-4,17);
});
