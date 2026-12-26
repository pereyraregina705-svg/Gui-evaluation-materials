'use strict';
// 只在本地分析排程规则，不连接手机，不调用模型。可在附件目录下运行 node audit-calendar.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'..','生成器');
const [S,Q,challenge]=['studio','audit','quality_experiment'].map(f=>require(path.join(src,f+'.js')));
const dest=process.argv[3]?path.resolve(process.argv[3]):fs.mkdtempSync(path.join(__dirname,'复跑-'));
fs.mkdirSync(dest,{recursive:true});
const save=(f,s)=>fs.writeFileSync(path.join(dest,f),s), lines=a=>a.map(x=>JSON.stringify(x)).join('\n')+'\n';
const min=s=>{let [a,b]=s.slice(-5).split(':').map(Number);return a*60+b};
const hh=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');
const clone=structuredClone;
function setup(r){
 const a=r.initial.messages[0].data.options.map(q=>[min(q.start),min(q.end)]), z=r.initial.events.map(v=>[min(v.start),min(v.end)]);
 const b=[...a].sort((p,q)=>p[0]-q[0]);return {a,b,z}
}
// 参考答案用逐分钟集合交集独立求解。仅适用于单日、整分钟、非跨午夜、至少有一个可选时段的本批任务。
function oracle({a,z}){
 const busy=new Set();for(const [s,e] of z){assert(s<e);for(let n=s;n<e;n++)busy.add(n)}
 const ok=a.filter(([s,e])=>{assert(s<e);for(let n=s;n<e;n++)if(busy.has(n))return false;return true});
 assert(ok.length);return Math.min(...ok.map(o=>o[0]));
}
const occ=(x,z)=>z.some(([s,e])=>s<=x&&x<e);
const strategies={
 '选展示第一项':({a})=>a[0][0],
 '固定选第二早':({b})=>b[1][0],
 '无视占用选最早':({b})=>b[0][0],
 '只排除同一开始时间':({b,z})=>b.find(([s])=>!z.some(([p])=>p===s))?.[0],
 '只检查开会的第一分钟':({b,z})=>b.find(([s])=>!occ(s,z))?.[0],
 '只检查首尾两分钟':({b,z})=>b.find(([s,e])=>!occ(s,z)&&!occ(e-1,z))?.[0],
 '完整区间核验':({b,z})=>b.find(([s,e])=>!z.some(([p,q])=>s<q&&p<e))?.[0]
};
const keys=Object.keys(strategies);
function evaluate(r,label,seed){
 const input=setup(r),ref=oracle(input),verified=Q.solve(r).target;
 assert.equal(min(verified.start),ref);
 assert.equal(min(r.expected.events.find(e=>e.id==='new-1').start),ref);
 const answers=Object.fromEntries(keys.map(k=>[k,strategies[k](input)]));
 const yes=Object.fromEntries(keys.map(k=>[k,answers[k]===ref]));
 const m=r.initial.messages[0].data,selected=m.options.find(t=>min(t.start)===answers[keys[4]]);
 const obs={id:S.publicId(r),before:clone(r.initial),message_snapshot_complete:true,invitation_log_complete:true,calendar_complete:true,evidence_location:'离线虚构观测',events:[...clone(r.initial.events),{id:'simulated',title:m.title,location:m.location,start:r.initial.day+' '+selected.start,end:r.initial.day+' '+selected.end}],invitations:[]};
 assert.equal(S.gradeRun(r,obs).status,yes[keys[4]]?'通过':'未通过');
 return {label,seed,slots:input.a.map(([p,q])=>hh(p)+'–'+hh(q)),events:input.z.map(([p,q])=>hh(p)+'–'+hh(q)),target:hh(ref),answers:Object.fromEntries(keys.map(k=>[k,Number.isFinite(answers[k])?hh(answers[k]):'无选项'])),yes};
}
const all=[],patterns=new Set(),fields=new Set(),sampleRows=[];
for(let seed=0;seed<100;seed++){
 const b=S.generate({ids:['C01','C02','C03'],seed});
 for(const row of b.privateRows){
  const v=evaluate(row,row.requirement_id+'-'+row.variant,seed);all.push(v);
  fields.add(JSON.stringify([row.initial,row.instruction]));patterns.add(JSON.stringify([v.slots,v.events]));
  if(seed===42)sampleRows.push(row);
 }
}
const raw=S.generate({seed:42}).privateRows;const probes=Q.shortcuts(raw);
const audited=[...new Set(probes.map(x=>x.code))];
const missing=[...new Set(raw.map(x=>x.requirement_id))].filter(s=>!audited.includes(s));
assert.equal(audited.length,8);assert.equal(raw.length,24);
assert.equal(fields.size,540);assert.equal(patterns.size,6);assert.equal(all.length,600);
const data=challenge.audit(raw);
const knownBad=data.cases.filter(u=>!u.expected_valid);
const knownOK=data.cases.filter(u=>u.expected_valid);
const lang=data.followup.filter(u=>!u.expected_valid);
const stock=all.filter(x=>x.seed===42);
const extra=all.filter(x=>x.seed===43&&/^(C01|C02)-/.test(x.label));
// 额外诊断对只借用 C02 的单题字段。它们不是原 C02 标准配对，绝不直接送入 v0.2 的配对验收。
function make(id,start,end){
 const r=clone(sampleRows.find(u=>u.requirement_id==='C02'&&u.variant==='original'));
 r.id='EXTRA-'+id;r.initial.events[0].start=r.initial.day+' '+start;r.initial.events[0].end=r.initial.day+' '+end;
 const ref=oracle(setup(r));const evt=r.expected.events.find(e=>e.id==='new-1');
 evt.start=r.initial.day+' '+hh(ref);evt.end=r.initial.day+' '+hh(ref+30);
 r.expected.events=[...clone(r.initial.events),evt];return r
}
const additions=[['D1a','09:30','09:50'],['D1b','09:29','09:50'],['D2a','09:32','09:38'],['D2b','09:12','09:18']].map(v=>make(...v));
const add=additions.map(x=>evaluate(x,x.id.replace('EXTRA-',''),'diagnosis'));
assert.deepEqual(add.map(x=>x.target),['09:00','10:00','09:00','10:00']);
function scores(set){
 let counts=Object.fromEntries(keys.map(k=>[k,set.filter(x=>x.yes[k]).length]));
 assert.equal(counts[keys[6]],set.length);
 return {n:set.length,correct:counts,detected:keys.slice(0,-1).filter(k=>counts[k]!==set.length).length}
}
const metrics={seeds:'0–99',distinct_fields:fields.size,patterns:patterns.size,checked:audited,not_probed:missing,all:scores(all),baseline:scores(stock),same_count_control:scores([...stock,...extra]),after_D1:scores([...stock,...add.slice(0,2)]),diagnostic:scores([...stock,...add]),builtInProbe:{original:probes.filter(x=>x.variant==='original'&&x.pass).length,variant:probes.filter(x=>x.variant==='variant'&&x.pass).length},fixtures:{invalid:[knownBad.filter(x=>!x.accepted).length,knownBad.length],valid:[knownOK.filter(x=>x.accepted).length,knownOK.length],additional_contradictions_accepted:[lang.filter(x=>x.accepted).length,lang.length],states:data.observations},scope:'无真实手机和模型运行。只检查排程选择。额外两对为针对已知规则构造的诊断题，不能用作未见测试。'};
assert.equal(metrics.all.correct[keys[4]],600);assert.deepEqual([metrics.baseline.detected,metrics.same_count_control.detected,metrics.after_D1.detected,metrics.diagnostic.detected],[4,4,5,6]);
save('summary.json',JSON.stringify(metrics,null,2)+'\n');save('600条规则明细.jsonl',lines(all));save('等量对照.json',JSON.stringify({stock,extra,additions:add},null,2)+'\n');
save('四道诊断题_研究端.jsonl',lines(additions.map((x,i)=>({id:add[i].label,source:'右侧边界或中间占用，非 C02 原始规格，不可混入正式盲测',instruction:x.instruction,initial:x.initial,expected:x.expected}))));
save('原工具检查.json',JSON.stringify({probes,mutations:data.counts,language:data.followup,observations:data.observations},null,2)+'\n');
console.log(JSON.stringify(metrics,null,2));

// 追加压力测试。事后提出第七条错误策略，用独立逻辑验证原始比较并枚举一个有界区间族。
function threePoint({b,z}){
 return b.find(([s,e])=>[s,Math.floor((s+e)/2),e-1].every(t=>!occ(t,z)))?.[0];
}
const ten=sampleRows.concat(additions);
const tenExtra=ten.map(r=>({label:r.id,prediction:hh(threePoint(setup(r))),reference:hh(oracle(setup(r)))}));
assert(tenExtra.length===10 && tenExtra.every(x=>x.prediction===x.reference));
const sweep=[];
for(let start=0;start<30;start++){
 for(let end=start+1;end<=30;end++){
  for(const shift of [0,30]){
   const left=540+shift+start,right=540+shift+end;
   const a=[[540,570],[600,630]],p={a,b:a,z:[[left,right]]};
   const reference=oracle(p), pred=threePoint(p);
   assert.equal(reference,shift===0?600:540);
   assert.equal(strategies[keys[6]](p),reference);
   assert.equal(min(Q.solve(make('grid',hh(left),hh(right))).target.start),reference);
   sweep.push({pair:1+(sweep.length>>1),overlap:!shift,busy:[hh(left),hh(right)],duration:end-start,reference:hh(reference),threePoints:hh(pred),miss:reference!==pred});
  }
 }
}
const overlaps=sweep.filter(v=>v.overlap), free=sweep.filter(v=>!v.overlap);
const countWrong=a=>a.filter(v=>v.miss).length;
const risk={panel10:tenExtra,conflictCases:overlaps.length,missed:countWrong(overlaps),freeCases:free.length,falseAlarm:countWrong(free),total:sweep.length,fullRuleCorrect:sweep.length,
  byMinutes:Array.from({length:30},(_,i)=>{const a=overlaps.filter(v=>v.duration===i+1);return {duration:i+1,total:a.length,missed:countWrong(a)}})};
assert.deepEqual([risk.conflictCases,risk.missed,risk.freeCases,risk.falseAlarm],[465,196,465,0]);
assert(sweep.find(v=>v.busy.join('-')==='09:06-09:09').miss);
save('第七种策略与穷举.json',JSON.stringify(risk,null,2)+'\n');
save('930条区间核验明细.jsonl',lines(sweep));
console.log('第七种规则的10题正确数、有限域重叠数、漏检数、无重叠数、误报数',risk.panel10.length,risk.conflictCases,risk.missed,risk.freeCases,risk.falseAlarm);

// 一次有限、可穷举的反馈选题试验。不使用模型，不要求任何手机权限。
const domain=[];
for(let a=0;a<28;a++)for(let b=a+1;b<29;b++)for(let c=b+1;c<30;c++)domain.push([a,b,c]);
const allows=(m,idx)=>m.some(i=>i>=idx*5&&i<idx*5+5);
function guess(sample,points){
 return sample.b.find(([s,e])=>{assert.equal(e-s,30);return points.every(i=>!occ(s+i,sample.z))})?.[0];
}
function inspect(row){
 const s=setup(row),answer=oracle(s);return m=>guess(s,m)===answer;
}
function passed(list,rows){
 const check=rows.map(inspect);return list.filter(m=>check.every(f=>f(m)));
}
const start=passed(domain,sampleRows),afterManual=passed(domain,ten);
assert.equal(domain.length,4060);assert.equal(start.length,406);assert.equal(afterManual.length,6);
const pool=Array.from({length:6},(_,i)=>[make('B'+i+'X',hh(540+5*i),hh(545+5*i)),make('B'+i+'Y',hh(570+5*i),hh(575+5*i))]);
for(const [i,rows] of pool.entries()){
 const ys=passed(domain,rows);
 assert.equal(ys.length,domain.filter(m=>allows(m,i)).length);
 assert(ys.every(m=>allows(m,i)));
 assert.deepEqual(rows.map(r=>oracle(setup(r))),[600,540]);
}
function combinations(xs,k) {
 if(k===0)return [[]];
 return xs.flatMap((x,n)=>combinations(xs.slice(n+1),k-1).map(t=>[x,...t]));
}
const ids=pool.map((_,i)=>i);
const stages=[],allocation=[];
let alive=start,chosen=[];
for(let k=1;k<=3;k++){
 const choices=ids.filter(i=>!chosen.includes(i)).map(i=>({i,left:passed(alive,pool[i]).length})).sort((a,b)=>a.left-b.left||a.i-b.i);
 const id=choices[0].i;chosen.push(id);alive=passed(alive,pool[id]);
 const results=combinations(ids,k).map(xx=>({k,indices:xx,surviving:passed(start,xx.flatMap(i=>pool[i])).length}));
 allocation.push(...results);const n=results.length;
 stages.push({k,items:6+k*2,steps:choices,chosen:[...chosen],left:alive.length,controlCombinations:n,randomMean:results.reduce((sum,r)=>sum+r.surviving,0)/n,randomBest:Math.min(...results.map(x=>x.surviving)),randomWorst:Math.max(...results.map(x=>x.surviving)),randomZero:results.filter(x=>!x.surviving).length});
}
assert.deepEqual(chosen,[1,2,3]);assert.deepEqual(stages.map(x=>x.left),[130,25,0]);
assert.equal(stages[2].randomMean,12.5);assert.equal(stages[2].randomZero,10);
const trial=chosen.flatMap(i=>pool[i]).map((r,i)=>evaluate(r,'P'+(i+1),'greedy'));
const full=[...stock,...trial];
const machine={population:domain.length,initialSurvivors:start.length,manualSurvivors:afterManual.length,manualOffsets:afterManual,
 pairs:pool.map(([r,t],i)=>({i,conflict:setup(r).z[0].map(hh),control:setup(t).z[0].map(hh)})),
 stages,finalPanel:scores(full),survivingRulesAtStart:start,
 scope:'固定每个候选的三个相对分钟，优先选最早的自认为空闲的时段。只比较固定假设族，不推断其他规则、模型或产品。对照是全部等概率不放回组合的算术均值。'};
save('自动补题.json',JSON.stringify(machine,null,2)+'\n');
save('随机对照全部组合.jsonl',lines(allocation));
save('试跑用十二题_研究端.jsonl',lines(full));
console.log('补题',stages.map(u=>[u.items,u.left,u.randomMean,u.randomZero,u.controlCombinations]));

// 明确加入一个无反馈的等间距基线。两种固定起点都报，避免因相位不同只展示有利对照。
const four=combinations(Array.from({length:30},(_,i)=>i),4);
const origin4=passed(four,sampleRows);
assert.equal(four.length,27405);assert.equal(origin4.length,3654);
const methods={'反馈贪心':chosen,'等距甲':[0,2,4],'等距乙':[1,3,5]};
const staticVs={};
for(const [method,picks] of Object.entries(methods)){
 staticVs[method]=picks.map((id,n)=>{
  const ix=picks.slice(0,n+1),rows=ix.flatMap(i=>pool[i]);
  const th=passed(start,rows).length,f=passed(origin4,rows).length;
  const allRows=sampleRows.concat(rows);
  const misses=allRows.filter(r=>strategies[keys[6]](setup(r))!==oracle(setup(r))).length;
  assert.equal(misses,0);
  return {pairs:ix,threePointSurvivors:th,fourPointSurvivors:f,referenceCorrect:allRows.length};
 });
}
// 等距甲已由原题强制包含第0分钟。余下三点至少各有一个落在两段长度为5的目标块：5×5×19＋2×10×5。
assert.deepEqual(Object.values(staticVs).map(s=>[s[2].threePointSurvivors,s[2].fourPointSurvivors]),[[0,125],[25,5*5*19+2*10*5],[0,125]]);
save('固定覆盖对照.json',JSON.stringify({start:{three:start.length,four:origin4.length},results:staticVs,scope:'四点规则事后增加，未用于选题。不是独立盲测。'},null,2)+'\n');
console.log('对照',Object.values(staticVs).map(s=>s[2]));
