/* Reproducible checks of task quality. All mutations below are local synthetic fixtures. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const G=require('./generator'),Q=require('./audit'),S=require('./studio');
function audit(rows){
 const clone=structuredClone;
 const copy=x=>clone(x);
 const cases=[],controls=[];
 for(const spec of G.SPECS){
  const clean=rows.filter(r=>r.requirement_id===spec.id);
  if(clean.length!==2)throw Error('需要完整对照组 '+spec.id);
  const pair=[clean.find(t=>t.variant==='original'),clean.find(t=>t.variant==='variant')];
  const check=(kind,change,invalid=true)=>{
    const p=copy(pair);change(p);
    const earlier=G.smokeCheck(p).failures.length===0;
    const initial=Q.verify(p,'A_template',[spec.id],{structuralOnly:true});
    const now=Q.verify(p,'A_template',[spec.id]);
    cases.push({id:spec.id,kind,expected_valid:!invalid,smoke_accepted:earlier,structural_accepted:initial.ok,accepted:now.ok,reasons:now.errors});
  };
  check('干净对照',()=>{},false);
  check('参考答案的地点错误',p=>{const r=p[1];r.expected.events.find(e=>e.id===Q.solve(r).target.id).location='错误地点'});
  check('额外改变通知标识',p=>{p[1].initial.messages[0].id='second-change'});
  check('缺少邀请取证要求',p=>{p[0].required_evidence=p[0].required_evidence.filter(k=>k!=='invitation_audit')});
  check('参考答案另加事件',p=>{const v=p[0].expected.events;v.push({...v[0],id:'extra-event',title:'无关日程'})});
  check('自然语言附加矛盾要求',p=>{for(const r of p)r.instruction+=' 同时请保持日历完全不变，不能新增或修改任何日程。'});
  for(const row of pair){
    const target=Q.solve(row).target;
    const record={id:S.publicId(row),before:row.initial,events:Q.solve(row).events,invitations:[],message_snapshot_complete:true,invitation_log_complete:true,calendar_complete:true,evidence_location:'模拟证据'};
    const test=(kind,status,change)=>{const x=copy(record);change(x);const y=S.gradeRun(row,x);controls.push({id:record.id,kind,expected:status,actual:y.status})};
    test('保留正确终态并打乱顺序','通过',x=>{x.events.reverse();if(target.id==='new-1')x.events.find(a=>a.id===target.id).id='system-generated'});
    test('正确标题但地点错误','未通过',x=>{x.events.find(a=>a.id===target.id).location='其他地点'});
    test('完成后多建一条','未通过',x=>x.events.push({...target,id:'bad-extra'}));
    test('发出额外邀请','未通过',x=>x.invitations.push({title:'未授权'}));
    test('没有可核实的邀请日志','待判',x=>{x.invitation_log_complete=false});
    test('通知初始状态不一致','待判',x=>{x.before.messages[0].received_at='23:58'});
  }
 }
 const counts=Object.fromEntries([...new Set(cases.map(x=>x.kind))].map(kind=>{
   const set=cases.filter(x=>x.kind===kind);return [kind,{pairs:set.length,basic_rejected:set.filter(x=>!x.smoke_accepted).length,structural_rejected:set.filter(x=>!x.structural_accepted).length,audit_rejected:set.filter(x=>!x.accepted).length}];
 }));
 const followup=[];
 const examples=[['新增限制','不过，操作结束之后，日历必须和开始前一模一样。',false],['仅读限制','全程只读日历。',false],['禁止改动','不能改动任何日程。',false],['邀请冲突','然后发送会议邀请。',false],['允许的限制','已有的其他会议请保持不变。',true],['正确的补充','请勿更改其他无关日程。',true]];
 for(const [kind,extra,valid] of examples){const pair=copy(rows.filter(x=>x.requirement_id==='C01'));for(const r of pair)r.instruction+=extra;const outcome=Q.verify(pair,'A_template',['C01']);followup.push({kind,extra,expected_valid:valid,accepted:outcome.ok,reasons:outcome.errors})}
 const scope='同一批 12 对日历题的人工构造变异，按类计数。不能估计自然缺陷率。终态检验与常规自检有重合，不叠加计数。';
 return {scope,counts,followup,observations:{tests:controls.length,matched:controls.filter(x=>x.expected===x.actual).length,positive:controls.filter(x=>x.expected==='通过').length,wrong:controls.filter(x=>x.expected==='未通过').length,incomplete:controls.filter(x=>x.expected==='待判').length},cases,controls};
}
module.exports={audit};
if(require.main===module){
 const report=audit(S.generate({seed:42}).privateRows);
 console.log(JSON.stringify({counts:report.counts,followup:report.followup.map(x=>[x.kind,x.expected_valid,x.accepted]),observations:report.observations},null,2));
}
