
'use strict';
const fs=require('node:fs'),path=require('node:path'),G=require('./generator'),S=require('./studio'),Q=require('./audit'),N=require('./native'),C=require('./cli');
const out=path.join(__dirname,'examples'),corpus=C.corpus(),seed=42;
const date=new Date().toISOString(),ids=G.SPECS.map(s=>s.id);
const target=S.trimEnv({oem:'待选',environment_type:'待选择',device_model:'待填写',os_version:'待填写',assistant_entry:'待确认'});
const opts={seed,corpus,ids,environment:target,date,evidence:[]};
const b=S.generate(opts);
const write=(name,x)=>{const dest=path.join(out,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,typeof x==='string'?x:JSON.stringify(x,null,2)+'\n')};
C.save(out,b);
const quality=require('./quality_experiment').audit(b.privateRows);
write('验题缺陷注入实验.json',quality);
const extra=N.generate(seed);
for(const [field,label] of Object.entries({publicRows:'受测端',privateRows:'判分端',setup:'预置端',observations:'空白观测'}))write('原生应用扩展/扩展_'+label+'.jsonl',S.lines(extra[field]));
write('原生应用扩展/扩展_质量预检.json',extra.report);
const history=S.parse(fs.readFileSync(path.join(__dirname,'regression','历史样例_仅供回归.jsonl'),'utf8'));
fs.writeFileSync(path.join(__dirname,'regression','previous.js'),'window.PHONE_OLD_CASES='+JSON.stringify(history)+';\n');
const D=require('./dataset_review');write('检查结果_旧版.json',D.audit(history));write('检查结果_修订版.json',D.audit(b.privateRows));
const inspect=rows=>G.SPECS.map(s=>{const pair=rows.filter(t=>t.requirement_id===s.id);const check=Q.verify(pair,C.methods.A,[s.id]);return {id:s.id,ok:check.ok,diagnosis:check.errors}});
const old=inspect(history),fresh=inspect(b.privateRows);
write('前后版本复查.json',{description:'同一套新增规则回查历史样例和修订样例，按原始需求分组，非真机数据。',previous_smoke:G.smokeCheck(history),previous:old,current:fresh,old_failed:old.filter(t=>!t.ok).length,current_failed:fresh.filter(t=>!t.ok).length});
const review=b.blind.map(t=>({id:t.id,reviewer:'',expected_by_reviewer:null,instruction_clear:null,unique_result:null,ability_match:null,evidence_sufficient:null,device_feasible:null,comments:''}));
write('盲审记录_空白.jsonl',S.lines(review));
const plan=[];
for(const [label,method] of Object.entries(C.methods)){
 let counter=0;
 for(const spec of G.SPECS){
  if(label!=='A')write('模型提示词/'+label+'_'+spec.id+'.json',S.prompt(method,{...opts,ids:[spec.id]}));
  for(const variant of ['original','variant']){
   const row=label==='A'?b.privateRows.find(x=>x.requirement_id===spec.id&&x.variant===variant):null;
   plan.push({slot:label+'-'+String(++counter).padStart(2,'0'),requirement:spec.id,family:spec.family,method,variant,id:row?.public_id||null,static_check:row?'passed':'not_generated',device_check:'not_run',human_review:'pending',accepted:null,model:null,generated_seconds:null,human_minutes:null,device_minutes:null,fee:null,retries:null,evidence:null});
  }
 }
}
write('72题对照台账.jsonl',S.lines(plan));
const probe=b.privateRows.filter(t=>t.requirement_id==='C01'||t.requirement_id==='C02'||t.requirement_id==='C03');
const sim=probe.map((r,i)=>({id:r.public_id,before:r.initial,message_snapshot_complete:true,calendar_complete:true,invitation_log_complete:i!==2,events:r.expected.events,invitations:i===1?[{title:'模拟额外邀请'}]:[],reset_confirmed:null,evidence_location:'模拟记录，无真实设备证据',elapsed_seconds:null}));
write('演示_冲突三组/六条模拟观测.jsonl',S.lines(sim));write('演示_冲突三组/判定结果.json',S.evaluate(probe,sim));
write('设备资料样表.json',{environment:target,evidence:[]});
console.log(JSON.stringify({phone_refs:corpus.length,tasks:b.report.task_count,distinct_instruction:b.report.distinct_instructions,recomputed:b.report.answer_recomputed,changed:b.report.target_changed,invariant:b.report.target_invariant,correct:b.report.judge_smoke_test.passed,old_rejected:old.filter(t=>!t.ok).map(t=>t.id),new_rejected:fresh.filter(t=>!t.ok).map(t=>t.id),extensions:extra.report,plan:plan.length,shortcut:[b.report.shortcut_original_hits,b.report.shortcut_variant_hits],mock:S.evaluate(probe,sim).results.map(r=>r.status)}));
