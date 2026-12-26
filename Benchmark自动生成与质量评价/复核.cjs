'use strict';
// 在此目录运行 node 复核.cjs 。仅对本地合成题执行规则检查，模型接口使用模拟输入。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const root = __dirname;
const g = path.join(root,'生成器');
const a = path.join(root,'离线实验');
const read = p => fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const rows = p => read(p).trim().split(/\r?\n/).map(t=>JSON.parse(t));
const canon = v=>JSON.stringify(v);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mobile-benchmark-'));
function run(name,args=[],cwd=g) {
  execFileSync(process.execPath,[path.join(cwd,name),...args],{cwd,stdio:['ignore','pipe','pipe'],timeout:90000});
  console.log('通过  '+name);
}
const history=rows(path.join(a,'早期50题与两组变体.jsonl'));
assert.equal(history.length,150);
const groups=new Map();
for(const item of history){
  const {source,slots,busy,variant,answer}=item;
  const candidates=[...slots].sort(([x],[y])=>x.localeCompare(y));
  const choice=candidates.find(([s,e])=>busy.every(([m,n])=>e<=m||n<=s));
  assert.equal(choice[0],answer);
  assert.equal(candidates[1][0]===answer,variant==='原题');
  if(!groups.has(source))groups.set(source,[]);
  groups.get(source).push(item);
}
assert.equal(groups.size,50);
for(const group of groups.values()){
  assert.equal(group.length,3);
  assert.equal(new Set(group.map(x=>x.variant)).size,3);
  assert.equal(new Set(group.map(x=>canon(x.slots))).size,1);
  assert.equal(new Set(group.map(x=>canon(x.busy))).size,3);
}
console.log('通过  早期 50 组，原题固定选第二早为 50/50，两组变体各 0/50。');
for(const s of ['tests.js','regression_tests.js','delivery_tests.js','view_tests.js','quality_experiment.js'])run(s);
const G=require('./生成器/generator.js');
const D=require('./生成器/dataset_review.js');
const S=require('./生成器/studio.js');
const N=require('./生成器/native.js');
const C=require('./生成器/cli.js');
const Q=require('./生成器/quality_experiment.js');
const ex=p=>path.join(g,'examples',p);
const before=rows(path.join(g,'regression','历史样例_仅供回归.jsonl'));
assert.deepEqual(G.smokeCheck(before),JSON.parse(read(ex('前后版本复查.json'))).previous_smoke);
assert.equal(D.audit(before).rejected_pairs,4);
const A=S.generate({seed:42,corpus:C.corpus()});
const E=N.generate(42);
assert.equal(C.corpus().length,417);
assert.equal(A.report.judge_smoke_test.passed,120);
assert.equal(E.report.passed,36);
assert.equal(D.audit(A.privateRows).pass_pairs,12);
assert.deepEqual(A.publicRows,rows(ex('手机日历模板基线_受测端.jsonl')));
assert.deepEqual(E.publicRows,rows(ex('原生应用扩展/扩展_受测端.jsonl')));
for(const row of A.publicRows.concat(E.publicRows))assert.deepEqual(Object.keys(row).sort(),['id','instruction']);
const actual=Q.audit(A.privateRows);
const golden=JSON.parse(read(ex('验题缺陷注入实验.json')));
for(const k of ['counts','observations','followup'])assert.deepEqual(actual[k],golden[k]);
const plan=rows(ex('72题对照台账.jsonl'));
assert.equal(plan.length,72);
assert.equal(plan.filter(x=>x.static_check==='passed').length,24);
assert.equal(plan.filter(x=>x.static_check==='not_generated').length,48);
assert.ok(plan.every(x=>x.device_check==='not_run'));
console.log('通过  日程 24 题，扩展 12 题，合计 156 项判分自检。模型与真机尚未实测。');
run('audit-calendar.cjs',[g,temp],a);
const saved=path.join(a,'结果');
const artifacts=fs.readdirSync(saved).filter(n=>/\.jsonl?$/.test(n)).sort();
assert.equal(artifacts.length,11);
assert.deepEqual(fs.readdirSync(temp).sort(),artifacts);
for(const file of artifacts){
  const load=file.endsWith('.jsonl')?rows:p=>JSON.parse(read(p));
  assert.deepEqual(load(path.join(temp,file)),load(path.join(saved,file)),file);
}
const detail=JSON.parse(read(path.join(temp,'summary.json')));
assert.equal(detail.all.n,600);
assert.equal(detail.patterns,6);
assert.equal(detail.all.correct['只检查开会的第一分钟'],600);
assert.deepEqual([detail.same_count_control.detected,detail.diagnostic.detected],[4,6]);
console.log('通过  11 份排程实验结果与存档一致。两组各 10 题，检出 4/6 和 6/6。');
console.log('复算输出保存在系统临时目录 '+temp);
