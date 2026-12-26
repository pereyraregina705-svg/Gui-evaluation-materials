(function(root,factory){
 const req=typeof module==='object',api=factory(req?require('./generator'):root.PhoneGuiBenchmark,req?require('./audit'):root.PhoneQA,req?require('./studio'):root.PhoneStudio);
 if(req)module.exports=api;root.DatasetReview=api;
})(globalThis,function(G,Q,S){
 'use strict';
 function audit(rows){
   if(!Array.isArray(rows)||!rows.length)throw Error('未找到题目。请导入日程判分端 JSONL。');
   const definitions=new Map(G.SPECS.map(s=>[s.id,s]));
   const byPair=new Map(),keyCounts=new Map(),fingerprints=new Map(),used=new Set(),methods=new Set();
   let wrong=0;
   for(const [i,row] of rows.entries()){
     if(!row||typeof row!=='object'||typeof row.pair_id!=='string'||!row.pair_id.trim())throw Error('第 '+(i+1)+' 条缺少配对号，请使用完整日程判分端数据。');
     const group=byPair.get(row.pair_id)||[];group.push(row);byPair.set(row.pair_id,group);
     keyCounts.set(row.id,(keyCounts.get(row.id)||0)+1);
     const state=G.stable([row.instruction,row.initial]);fingerprints.set(state,(fingerprints.get(state)||0)+1);
     if(definitions.has(row.requirement_id))used.add(row.requirement_id);
     methods.add(row.generator_method);
   }
   const results=[];
   for(const [name,pair] of byPair.entries()){
     const first=pair[0],id=first.requirement_id,problems=[],s=definitions.get(id);
     const append=str=>problems.push(str);
     if(!s)append('未知需求编号');
     if(pair.some(x=>keyCounts.get(x.id)>1))append('题号在文件内重复');
     if(pair.some(x=>fingerprints.get(G.stable([x.instruction,x.initial]))>1))append('指令和初始状态与其他题重复');
     let basic=null,verified=null;
     try{
       basic=G.smokeCheck(pair);
       verified=Q.verify(pair,first.generator_method,[id]);
       for(const e of verified.errors)append(e);
     }catch(e){append('不完整数据，需人工核对 '+e.message)}
     if(problems.length)wrong++;
     results.push({pair_id:name,requirement_id:id,capability:s?.capability||'待核对',method:first.generator_method,task_count:pair.length,
       smoke_passed:!!basic&&basic.total>0&&basic.total===basic.passed,pass:!problems.length,problems:[...new Set(problems)],
       recomputed:verified?.solved||0,decision:problems.length?'退回修订':'待人工与真机复核'});
   }
   return {task_count:rows.length,pair_count:byPair.size,methods:[...methods],unique_requirements:used.size,unique_material:fingerprints.size,
    registered_requirements:definitions.size,uncovered:[...definitions.keys()].filter(x=>!used.has(x)),
    smoke_passed_pairs:results.filter(x=>x.smoke_passed).length,pass_pairs:byPair.size-wrong,rejected_pairs:wrong,
    device_execution:'not_verified',human_review:'pending',scope:'仅适用于本工具日程规格。对照题成组判断。覆盖数以已登记需求为限，未选需求仅提示。',results};
 }
 return {audit};
});
