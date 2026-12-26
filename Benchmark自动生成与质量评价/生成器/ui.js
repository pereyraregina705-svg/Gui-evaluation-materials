(()=>{
 'use strict';
 const G=window.PhoneGuiBenchmark,Q=window.PhoneQA,S=window.PhoneStudio,refs=window.PHONE_GUI_REFERENCE_INDEX||[];
 const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const json=x=>JSON.stringify(x,null,2);
 const download=(name,value,type='application/x-ndjson')=>{
   const anchor=document.createElement('a'),url=URL.createObjectURL(new Blob([value],{type:type+';charset=utf-8'}));
   anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
 };
 const checks=(selector)=>[...document.querySelectorAll(selector+' input:checked')].map(x=>x.value);
 const env=()=>S.trimEnv(Object.fromEntries(['oem','environment_type','device_model','os_version','assistant_entry'].map(k=>[k,$(k).value.trim()])));
 const params=()=>({day:$('taskDay').value||null,ids:checks('#requirements'),evidence:checks('#evidenceChoices'),environment:env(),corpus:refs,model:$('modelName').value.trim(),seed:Number($('seed').value)});
 const message=(v,bad=false)=>{const t=$('importStatus');t.className=bad?'err':'note';t.textContent=v};
 const cta=['exportPublic','exportPrivate','exportSetup','exportBlind','exportReport','exportObservations','evaluate'];
 let batch=null,run=null;
 const show=(s,good=false)=>'<span class="tag '+(good?'good':'warn')+'">'+esc(s)+'</span>';
 function populate(id,arr,fn,selected){
   for(const item of arr){
     const label=document.createElement('label');label.className=id==='requirements'?'req':'';
     label.innerHTML='<input type="checkbox" '+(selected?'checked ':'')+'value="'+esc(item.id||item)+'"><span>'+fn(item)+'</span>';
     $(id).append(label);
   }
 }
 populate('requirements',G.SPECS,x=>'<b>'+x.id+'　'+esc(x.family)+'</b><small>'+esc(x.capability)+'</small>',true);
 populate('evidenceChoices',G.EVIDENCE,x=>esc(G.EVIDENCE_LABELS[x]),false);
 function references(){
   const ids=checks('#requirements');$('reqCount').textContent=ids.length+' / '+G.SPECS.length+' 项';
   const unique=new Map(S.refsFor(ids,refs,2).map(r=>[r.key,r]));
   $('referenceCount').textContent=refs.length+' 条手机记录';
   $('references').innerHTML=[...unique.values()].slice(0,4).map(r=>'<article class="ref"><b>'+esc(r.project+' · '+r.task_id)+'</b><p>'+esc(r.task)+'</p><small>'+esc(r.check)+'</small> '+(/^https:\/\//.test(r.source_url)?'<a href="'+esc(r.source_url)+'" rel="noopener noreferrer" target="_blank">查阅原始样本 ↗</a>':'')+'</article>').join('')||'<p class="hint">当前选择没有匹配记录。</p>';
 }
 function resetResults(){
   batch=null;run=null;
   $('fixtureId').innerHTML='';$('downloadGuide').disabled=true;$('downloadICS').disabled=true;$('fixtureTip').textContent='生成后可按题号准备手机初态。';
   for(const key of cta)$(key).disabled=true;
   $('saveRun').disabled=true;$('runOutput').textContent='';$('observationData').value='';
   $('metrics').innerHTML='';$('gates').innerHTML='';$('caseList').innerHTML='';$('overallTag').textContent='待生成';
   $('overallTag').className='tag warn';$('resultCount').textContent='等待生成';
   $('promptText').value='';$('promptArea').hidden=true;
 }
 function choose(){
   const isA=$('method').value==='A_template';
   $('taskDay').disabled=!isA;$('generate').hidden=!isA;$('makePrompt').hidden=isA;$('modelSection').hidden=isA;
   resetResults();references();message(isA?'生成后可单独导出指令、预置材料和判分数据。':'先生成本轮提示词，再导入模型的原始返回。B 只使用统一规格，C 额外提供参考样本与设备资料。');
 }
 const answer=e=>esc(e.title+' · '+e.start+'–'+e.end.slice(11)+' · '+e.location);
 function summary(){
   const r=batch.report;
   $('resultCount').textContent=r.task_count+' 道 · '+r.pairs+' 对 · '+r.method;
   $('overallTag').textContent='离线预检通过';$('overallTag').className='tag good';
   $('metrics').innerHTML=[['候选题',r.task_count],['独立复算',r.answer_recomputed+'/'+r.task_count],['单因素配对',r.one_factor_checked+'/'+r.pairs],['判分自检',r.judge_smoke_test.passed+'/'+r.judge_smoke_test.total]].map(x=>'<div class="metric"><b>'+x[1]+'</b><small>'+x[0]+'</small></div>').join('');
   const gaps=r.missing_planned_evidence.map(k=>G.EVIDENCE_LABELS[k]).join('、');
   const status=[['正确目标的变化',r.target_changed+' 组变化 · '+r.target_invariant+' 组保持',true],['去重后的题面与初态',r.unique_instruction_and_state+' 份 · 指令文本 '+r.distinct_instructions+' 种',true],['简化规则命中目标字段',r.shortcut_pair_count?'原题 '+r.shortcut_original_hits+'/'+r.shortcut_pair_count+' · 变体 '+r.shortcut_variant_hits+'/'+r.shortcut_pair_count:'当前需求未配置',false],['证据计划',gaps?'缺 '+gaps:'已勾选，待真机核实',false],['设备试跑与复位','未验证',false],['盲审与多助手区分度','未测量',false]];
   $('gates').innerHTML=status.map(([k,t,g])=>'<div class="gate"><b>'+esc(k)+'</b>'+show(t,g)+'</div>').join('');
   const panel=row=>{
     const p=S.preparation(row),events=p.events.map(e=>e.title+' · '+e.start+'–'+e.end.slice(-5)+' · '+e.location);
     const probe=r.shortcuts.find(s=>s.id===row.id);
     return '<div class="detail"><span class="code">'+esc(p.id)+'</span><h4>'+esc(row.variant==='original'?'原题':'单因素变体')+'</h4><p>'+esc(row.instruction)+'</p><b>日历初态</b><p>'+esc(events.join(' / ')||'空')+'</p><b>手机通知</b><p>'+p.notices_in_display_order.map(esc).join('<br>')+'</p><b>复算目标 · 私有</b><p>'+answer(Q.solve(row).target)+'</p>'+(probe?'<div class="probe">'+esc(probe.rule)+' → '+esc(probe.picked)+'　'+show(probe.pass?'命中':'未命中',!probe.pass)+'</div>':'')+'<details><summary>查看完整判分数据</summary><pre>'+esc(json(row))+'</pre></details></div>';
   };
   $('caseList').innerHTML=batch.details.map((d,i)=>{
     const group=batch.privateRows.filter(x=>x.requirement_id===d.requirement);
     const a=group.find(x=>x.variant==='original'),b=group.find(x=>x.variant==='variant');
     return '<details class="case" '+(i===0?'open':'')+'><summary><span class="code">'+esc(d.requirement)+'</span> '+esc(a.target_capability)+' '+show(d.relation==='changes'?'目标应改变':'目标应保持',true)+'</summary><p class="hint">'+esc(a.mutation_axis)+'</p><div class="comparison">'+panel(a)+panel(b)+'</div></details>';
   }).join('');
   for(const key of cta)$(key).disabled=false;
   $('fixtureId').innerHTML=batch.privateRows.map(t=>'<option value="'+esc(t.public_id)+'">'+esc(t.requirement_id+' · '+(t.variant==='original'?'原题':'变体')+' · '+t.public_id)+'</option>').join('');setFixture();
 }
 function currentFixture(){return batch?.setup.find(p=>p.id===$('fixtureId').value)||batch?.setup[0]}
 function setFixture(){const p=currentFixture();$('downloadGuide').disabled=!p;$('downloadICS').disabled=!p?.events?.length;$('fixtureTip').textContent=!p?'等待生成':p.events.length?'本题预置 '+p.events.length+' 个初始事件。仅导入当题，时区为上海。下一题开始前先复位。':'本题初始日历为空，无需 ICS 文件。通知材料见预置说明。'}
 $('fixtureId').onchange=setFixture;
 $('downloadGuide').onclick=()=>{const p=currentFixture();if(p)download(p.id+'.txt',window.PhoneFixtures.guide(p),'text/plain')};
 $('downloadICS').onclick=()=>{const p=currentFixture();if(p?.events.length)download(p.id+'.ics',window.PhoneFixtures.render(p),'text/calendar')};
 function build(){
   resetResults();
   try{
     const opts=params();
     if(!opts.ids.length)throw Error('请至少选择一项能力。');
     if($('seed').value.trim()===''||!Number.isSafeInteger(opts.seed))throw Error('请填写整数种子。');
     const method=$('method').value;
     batch=method==='A_template'?S.generate(opts):S.importRows($('modelRows').value,method,opts);
     summary();message('已通过结构、答案复算与成对检查。设备可执行性和自然语言含义仍待复核。');
   }catch(e){resetResults();message(e.message,true)}
 }
 $('selectAll').onclick=()=>setChoice(G.SPECS.map(x=>x.id));
 $('selectNone').onclick=()=>setChoice([]);
 function setChoice(ids){document.querySelectorAll('#requirements input').forEach(x=>x.checked=ids.includes(x.value));choose()}
 $('matchNeed').onclick=()=>{
   const hits=G.matchRequirements($('needText').value,6);
   const chosen=hits.filter(x=>x.score>=Math.max(1.5,(hits[0]?.score||0)*.53));
   if(!chosen.length){$('matchStatus').textContent='暂未匹配到日程能力。可手动选择或使用下方的系统应用扩展。';setChoice([]);return}
   setChoice(chosen.map(x=>x.id));$('matchStatus').textContent='已选择 '+chosen.map(x=>x.id).join('、')+'，可手动调整。';
 };
 $('clearEvidence').onclick=()=>{document.querySelectorAll('#evidenceChoices input').forEach(x=>x.checked=false);choose()};
 $('requirements').onchange=choose;$('evidenceChoices').onchange=choose;$('method').onchange=choose;
 for(const key of ['oem','environment_type','device_model','os_version','assistant_entry','seed','taskDay','modelName'])$(key).addEventListener('input',choose);
 $('generate').onclick=build;$('importModel').onclick=build;
 $('makePrompt').onclick=()=>{try{const p=S.prompt($('method').value,params());$('promptText').value=p;$('promptArea').hidden=false;message('提示词已就绪，当前仍未生成模型候选。')}catch(e){message(e.message,true)}};
 $('downloadPrompt').onclick=()=>download('出题提示词_'+$('method').value+'.json',$('promptText').value,'application/json');
 const exports={exportPublic:['受测指令','publicRows'],exportSetup:['评测员预置','setup'],exportBlind:['盲审题本','blind'],exportPrivate:['私有判分','privateRows'],exportObservations:['待填观测','observations']};
 for(const [key,[name,k]] of Object.entries(exports))$(key).onclick=()=>{if(batch)download('手机GUI_'+batch.report.method+'_'+name+'.jsonl',S.lines(batch[k]))};
 $('exportReport').onclick=()=>{if(batch)download('手机GUI_'+batch.report.method+'_质量预检.json',json(batch.report),'application/json')};
 $('evaluate').onclick=()=>{
   $('saveRun').disabled=true;run=null;
   try{if(!batch)throw Error('请先生成任务');run=S.evaluate(batch.privateRows,S.parse($('observationData').value));$('runOutput').textContent='本批 '+run.planned+' 道，提交 '+run.submitted+' 道。通过 '+run.pass+'，未通过 '+run.fail+'，待判 '+run.unknown+'。确认复位 '+run.reset_confirmed+' 道。\n'+run.results.map(r=>[r.id,r.status,...r.errors].join('　')).join('\n');$('saveRun').disabled=false}
   catch(e){$('runOutput').textContent=e.message}
 };
 $('modelRows').oninput=()=>{if(batch){resetResults();message('模型结果已变动，请重新导入检查。')}};
 $('observationData').oninput=()=>{run=null;$('runOutput').textContent='';$('saveRun').disabled=true};
 $('saveRun').onclick=()=>{if(run)download('手机GUI_观测判定.json',json(run),'application/json')};
 $('demo').onclick=()=>{$('method').value='A_template';$('seed').value='42';$('taskDay').value='';setChoice(['C01','C02','C03']);build();$('resultTitle').scrollIntoView({behavior:'smooth'})};
 choose();build();
})();
