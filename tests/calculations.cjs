'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
for (const file of ['data', 'calculations']) {
  vm.runInContext(fs.readFileSync(__dirname + '/../assets/js/' + file + '.js','utf8'), context);
}
const { calculate, coverageStatus, growth } = context;
const defaults = vm.runInContext('sales.defaults',context);
const result = params => calculate({...defaults, ...params});
assert.equal(growth(92, undefined), null);
for (const [from,to,change] of [[92,127,38],[127,176,38.6],[92,176,91.3],[9,14,55.6],[14,18,28.6],[9,18,100]]) {
  assert.equal(+growth(to,from).toFixed(1), change);
}
for (const [managers,power,percent,status] of [[5,35,72.9,'deficit'],[6,42,87.5,'deficit'],[7,49,102.1,'balance'],[8,56,116.7,'surplus'],[10,70,145.8,'surplus']]) {
  const r = result({managers});
  assert.deepEqual([r.capacity,+r.coverage.toFixed(1),r.status],[power,percent,status]);
}
for (const [scenario,hours,people] of [['usual',48,7],['live',114.5,17],['peak',188.2,27]]) {
  const r = result({scenario});
  assert.deepEqual([+r.demand.toFixed(1),r.minimum],[hours,people]);
  for(const [schedule,base,rec] of [[5,10,12],[6,9,10]]) {
    const s = result({scenario,schedule}).permanent;
    assert.deepEqual([s.shifts,s.base,s.recommended],[49,base,rec]);
  }
}
assert.deepEqual([99.9,100,110,110.01].map(coverageStatus),['deficit','balance','balance','surplus']);
let count = 0;
for (const scenario of ['usual','live','peak'])
for (const schedule of [5,6])
for (let hours=4;hours<=8;hours+=.5)
for (let reserve=0;reserve<=30;reserve++)
for (let managers=1;managers<=35;managers++) {
  const r = result({scenario,schedule,hours,reserve,managers});
  assert.ok(r.minimum*hours >= r.demand && (r.minimum-1)*hours < r.demand);
  assert.equal(r.capacity,managers*hours);
  assert.ok(Math.abs(r.workload*managers-r.demand)<1e-8);
  assert.equal(r.balance,r.capacity-r.demand);
  assert.equal(r.status,r.balance<0?'deficit':r.capacity*10>r.demand*11?'surplus':'balance');
  const p = r.permanent, available = schedule*(100-reserve);
  assert.equal(p.shifts,Math.ceil(48/hours)*7);
  assert.ok(p.recommended*available >= p.shifts*100 && (p.recommended-1)*available < p.shifts*100);
  count++;
}
console.log('OK: growth, bounds, baseline and',count,'configurations');
