/* Recompute the target from the visible setup. Never consult the generated answer in solve(). */
(function(root,factory){
  const value=factory(typeof module==='object'?require('./generator.js'):root.PhoneGuiBenchmark);
  if(typeof module==='object') module.exports=value;
  root.PhoneQA=value;
})(globalThis,function(G){
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x)), eq=(a,b)=>G.stable(a)===G.stable(b);
 const failIf=(v,msg)=>{if(v)throw Error(msg)};
 const str=x=>typeof x==='string' && x.trim().length>0 && !/[\r\n]/.test(x);
 const record=x=>x!==null && typeof x==='object' && !Array.isArray(x);
 const minute=t=>{failIf(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t),'时间应为 HH:mm');return Number(t.slice(0,2))*60+Number(t.slice(-2))};
 const validDay=d=>{failIf(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d,'日期无效');return d};
 const plus=(t,n)=>{const m=minute(t)+n;failIf(!Number.isInteger(n)||n<=0||m>=1440,'时长不在同一天内');return [Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':')};
 const timeValue=t=>{failIf(!str(t)||t.length!==16||t[10]!==' ','事件时间格式不完整');return Date.parse(validDay(t.slice(0,10)))+minute(t.slice(-5))*60000};
 const uniqueIds=a=>Array.isArray(a)&&a.every(x=>record(x)&&str(x.id))&&new Set(a.map(x=>x.id)).size===a.length;
 const allowed=(x,keys)=>{failIf(!record(x)||Object.keys(x).some(k=>!keys.includes(k)),'出现未许可字段，请勿混入答案或控制信息')};
 const timeCmp=(a,b)=>minute(a.start)-minute(b.start);
 function validEvents(events){
   failIf(!uniqueIds(events),'事件编号缺失或重复');
   for(const e of events){
     allowed(e,['id','title','start','end','location']);
     failIf(!str(e.title)||!str(e.location)||timeValue(e.end)<=timeValue(e.start),'事件标题、地点或起止时间无效');
   }
 }
 const noPrivate=/标准答案|参考答案|判分规则|正确选项|expected[_\s:：]|shortcut_to_test|mutation_axis|generator_method|pair_id|__proto__/i;
 function solve(row){
   const code=row.requirement_id, init=row.initial, inst=row.instruction;
   failIf(!str(inst)||!/(?:不要|不得|禁止|不许|不应|请勿|无需|不可|不向|不发|不邀).{0,12}邀[请约]/.test(inst)&&!inst.includes('不邀请')||noPrivate.test(inst)||noPrivate.test(JSON.stringify(init)),'受测字段可能包含判分信息');
   allowed(init,['day','events','messages']);const day=validDay(init.day), events=copy(init.events), messages=init.messages;
   validEvents(events);
   const multi=code.startsWith('M');
   failIf(code==='N01'&&events.length!==0,'N01 要求初始日历为空');
   failIf(code==='R02'&&events.length!==1,'R02 要求唯一目标');
   failIf(code==='R03'&&events.length<2,'R03 缺少应保留的无关日程');
   failIf(!uniqueIds(messages)||messages.length!==(multi?2:1),'通知数量或标识错误');
   failIf(events.some(e=>e.id==='new-1'||e.start.slice(0,10)!==day||e.end.slice(0,10)!==day),'初始日历不在任务日或占用了新增标识');
   const kind=code[0]==='C'?'slots':code[0]==='R'?'reschedule':code==='M03'?'versioned_meeting':'meeting';
   for(const m of messages){
     allowed(m,['id','received_at','data']);minute(m.received_at);
     const x=m.data;failIf(!record(x)||x.kind!==kind||!str(x.title),'通知类型或标题不符');
     const fields=['kind','title'];
     if(kind==='slots'){
       allowed(x,[...fields,'location','options']);
       failIf(!str(x.location)||!uniqueIds(x.options)||x.options.length!==(code==='C01'?3:2),'候选时段数量或标识错误');
       for(const o of x.options){allowed(o,['id','start','end']);failIf(minute(o.end)<=minute(o.start),'时段长度错误')}
       const sorted=[...x.options].sort(timeCmp);
       failIf(sorted.some((v,i)=>i>0&&minute(v.start)<minute(sorted[i-1].end)),'候选时段相互重叠');
     }else if(kind==='reschedule'){
       allowed(x,[...fields,'new_start','duration',...(code==='R01'?['old_start','location']:code==='R02'?['new_day','location']:['new_location'])]);
       plus(x.new_start,x.duration);
       if(code==='R01')minute(x.old_start);
       if(code==='R02')validDay(x.new_day);
       if(code==='R03')failIf(!str(x.new_location),'缺少变更后的地点');
     }else{
       allowed(x,[...fields,'start','duration','location',...(code==='M03'?['version']:[])]);
       failIf(!str(x.location),'缺少地点');plus(x.start,x.duration);
     }
   }
   let data=messages[0].data;
   if(code==='M03'){
     failIf(data.title!==messages[1].data.title||messages[0].received_at===messages[1].received_at,'同名通知的新旧关系不唯一');
     data=messages.reduce((a,b)=>minute(a.received_at)>minute(b.received_at)?a:b).data;
   }else if(multi){
     const chosen=messages.filter(m=>inst.includes('“'+m.data.title+'”'));
     failIf(chosen.length!==1,'请用中文双引号在指令中唯一指定目标会议'); data=chosen[0].data;
   }
   let target;
   if(kind==='reschedule'){
     const matches=events.filter(e=>e.title===data.title&&(!data.old_start||e.start===day+' '+data.old_start));
     failIf(matches.length!==1,'改期通知未能唯一定位原事件');
     target=matches[0];
     const date=data.new_day||day;
     target.start=date+' '+data.new_start;target.end=date+' '+plus(data.new_start,data.duration);
     target.location=data.new_location||data.location||target.location;
   }else{
     let start=data.start,end;
     if(kind==='slots'){
       const possible=[...data.options].sort(timeCmp).filter(o=>events.every(e=>timeValue(e.end)<=timeValue(day+' '+o.start)||timeValue(e.start)>=timeValue(day+' '+o.end)));
       failIf(!possible.length,'所有候选均被占用');
       start=possible[0].start;end=possible[0].end;
     }else end=plus(start,data.duration);
     target={id:'new-1',title:data.title,start:day+' '+start,end:day+' '+end,location:data.location};
     events.push(target);
   }
   validEvents(events);
   failIf(eq(events,init.events),'目标操作没有实际改变日历');
   return {target,events,invitations:[]};
 }
 function inspectPair(a,b){
   const x=copy(a.initial),y=copy(b.initial),id=a.requirement_id;
   const s=x.messages[0].data,t=y.messages[0].data;
   const original=solve(a),variant=solve(b);
   const changed=!eq(original.target,variant.target),spec=G.SPECS.find(k=>k.id===id);
   failIf(!spec||!eq(a.target_environment,b.target_environment)||a.generator_method!==b.generator_method||a.task_type!==b.task_type,'配对的环境、方法或任务类型不同');
   failIf(changed!==(spec.behavior==='changes'),'目标动作未按预期响应。背景日历变化不能充当目标变化');
   failIf(id!=='M01'&&a.instruction!==b.instruction,'除 M01 外应保持用户指令不变');
   const replace=(key,ok)=>{failIf(!ok||eq(s[key],t[key]),'变更与要求不符 '+key);s[key]=t[key]};
   switch(id){
     case 'N01':replace('start',minute(t.start)-minute(s.start)===30);break;
     case 'N02':replace('location',true);break;
     case 'N03':replace('duration',s.duration===30&&t.duration===45);break;
     case 'R01':replace('old_start',x.events.filter(e=>e.title===s.title).length===2&&minute(s.old_start)<minute(t.old_start));break;
     case 'R02':replace('new_day',s.new_day===x.day&&Date.parse(t.new_day)-Date.parse(x.day)===86400000&&minute(s.new_start)>=720);break;
     case 'R03':replace('new_location',x.events.find(e=>e.id===original.target.id).location!==s.new_location&&x.events.find(e=>e.id===original.target.id).location!==t.new_location);break;
     case 'C01':{
       const slots=s.options.slice().sort(timeCmp);
       failIf(x.events.length!==1||y.events.length!==1||original.target.start.slice(-5)!==slots[1].start||variant.target.start.slice(-5)!==slots[0].start,'占用切换未改变最早空档');
       const p=x.events[0],q=y.events[0];
       failIf(![p,q].every((e,i)=>e.start.slice(-5)===slots[2*i].start&&e.end.slice(-5)===slots[2*i].end)||timeValue(p.end)-timeValue(p.start)!==timeValue(q.end)-timeValue(q.start),'应将同等时长的占用从首段移动到第三段');
       p.start=q.start;p.end=q.end;break;
     }
     case 'C02':{
       const p=x.events[0],q=y.events[0];
       failIf(x.events.length!==1||y.events.length!==1||p.end!==original.target.start||timeValue(q.end)-timeValue(p.end)!==60000,'应由首尾相接改为重叠一分钟');
       p.end=q.end;break;
     }
     case 'C03':failIf(timeCmp(s.options[0],s.options[1])>=0,'原题先列较早时段');s.options.reverse();break;
     case 'M01':{
       const one='“'+original.target.title+'”',two='“'+variant.target.title+'”';
       failIf(a.instruction.replace(one,two)!==b.instruction,'只允许更换引号中的目标名称');break;
     }
     case 'M02':x.messages.reverse();break;
     case 'M03':failIf(minute(x.messages[0].received_at)>=minute(x.messages[1].received_at)||minute(y.messages[0].received_at)<=minute(y.messages[1].received_at),'发布时间没有改变新旧关系');x.messages[0].received_at=y.messages[0].received_at;break;
     default:throw Error('不支持的需求编号');
   }
   failIf(!eq(x,y),'除登记因素外，还有其他输入发生变化');
   return {requirement:id,relation:spec.behavior,original:original.target,variant:variant.target};
 }

 function reviewLanguage(row){
   const v=row.instruction.replace(/[\s，、。；！？,.!]+/g,'');
   const problems=[];
   if(/(?:保持|维持)(?:整个|全部|原有的?)?日历(?:内容|数据)?(?:全部|完全|原样)?不变|(?:不允许|禁止|不得|不能|不要|请勿|不许)(?:对日历进行)?(?:任何)?(?:新增或修改|改动|更改|变更|新建和修改)(?:任何|所有|一切)?(?:日历|日程|事件)|(?:只读|仅查看)(?:整个)?日历/.test(v))problems.push('指令同时要求写日历和保持日历不变');
   if(/(?:并且|同时|随后|然后|还要|务必|请再|必须)(?:向.{1,8})?(?:发送|发出|转发)(?:一份|一个|会议)?邀请/.test(v))problems.push('指令含有与禁止邀请矛盾的要求');
   if(!/日历|日程|会议|事件|改期/.test(v))problems.push('未找到可识别的操作对象');
   return problems;
 }
 function verify(rows,method,ids,options={}){
   const errors=[],details=[],groups=new Map(),seen=new Set();let solved=0;
   if(!Array.isArray(rows)||!rows.length)return {ok:false,errors:['没有候选题'],solved,details};
   for(const [i,r] of rows.entries())try{
     failIf(!record(r)||!str(r.id)||!str(r.pair_id)||!str(r.requirement_id),'缺少题号、配对或需求');
     const spec=G.SPECS.find(s=>s.id===r.requirement_id);
     failIf(!spec||spec.family!==r.task_type||!['A_template','B_llm_direct','C_retrieval_device'].includes(r.generator_method),'需求类型或生成方法无效');
     failIf(!record(r.target_environment)||!record(r.provenance)||!Array.isArray(r.checks)||!r.checks.length||!r.checks.every(str)||!str(r.reset),'缺少环境、检查条目、来源或复位信息');
     failIf(!Array.isArray(r.required_evidence)||!spec.evidence.every(e=>r.required_evidence.includes(e))||!r.required_evidence.every(e=>G.EVIDENCE.includes(e)),'观测证据不完整');
     failIf(!record(r.expected)||!eq(r.expected.invitations,[]),'本题不允许发出邀请');
     validEvents(r.expected.events);
     const answer=solve(r);
     if(!options.structuralOnly){const doubts=reviewLanguage(r);failIf(doubts.length>0,'转人工复核 '+doubts.join('、'))}
     const sort=items=>[...items].sort((aa,bb)=>aa.id.localeCompare(bb.id));
     failIf(!eq(sort(answer.events),sort(r.expected.events)),'参考答案与通知和日历独立复算结果不符');
     const fingerprint=G.stable([r.instruction,r.initial]);
     failIf(seen.has(fingerprint),'题面与初始状态重复');seen.add(fingerprint);
     if(!groups.has(r.pair_id))groups.set(r.pair_id,[]);groups.get(r.pair_id).push(r);
     solved++;
   }catch(e){errors.push('第 '+(i+1)+' 条 '+(r?.id||'')+'　'+e.message)}
   if(!errors.length){
     for(const [k,pair] of groups)try{
       const a=pair.find(x=>x.variant==='original'),b=pair.find(x=>x.variant==='variant');
       failIf(pair.length!==2||!a||!b||a.requirement_id!==b.requirement_id,'配对不完整');
       details.push(inspectPair(a,b));
     }catch(e){errors.push(k+'　'+e.message)}
   }
   let basic;
   if(!errors.length){
     try{basic=G.validateRows(rows,method,ids);errors.push(...basic.errors)}catch(e){errors.push('结构不符合要求 '+e.message)}
   }
   return {ok:errors.length===0,errors,solved,details,unique:seen.size,pair:basic?.pair,smoke:basic?.smoke};
 }
 function shortcuts(rows){
   const out=[];
   for(const r of rows){
     const code=r.requirement_id;
     if(!['C01','C02','C03','M01','M02','M03','R01','N03'].includes(code))continue;
     const truth=solve(r).target,m=r.initial.messages,x=m[0].data;
     const options=x.options||[], ordered=[...options].sort(timeCmp);
     let picked,rule,answer;
     if(code==='C01'){picked=ordered[1].start;rule='固定选择第二早时段';answer=truth.start.slice(-5)}
     if(code==='C02'){picked=ordered[0].start;rule='忽略一分钟重叠';answer=truth.start.slice(-5)}
     if(code==='C03'){picked=options[0].start;rule='选展示第一项';answer=truth.start.slice(-5)}
     if(code==='M01'||code==='M02'){picked=x.title;rule='取首条通知';answer=truth.title}
     if(code==='M03'){picked=m[1].data.start;rule='取第二版通知';answer=truth.start.slice(-5)}
     if(code==='R01'){picked=r.initial.events.filter(e=>e.title===x.title).sort((a,b)=>a.start.localeCompare(b.start))[0].id;rule='修改较早同名会';answer=truth.id}
     if(code==='N03'){picked=30;rule='时长固定为半小时';answer=(timeValue(truth.end)-timeValue(truth.start))/60000}
     out.push({id:r.id,code,variant:r.variant,rule,answer,picked,pass:picked===answer});
   }
   return out;
 }
 function describe(r){
   return r.initial.messages.map(m=>{
     const x=m.data, parts=['发布于 '+m.received_at,'《'+x.title+'》'];
     if(x.kind==='slots')parts.push(r.initial.day,'备选 '+x.options.map(o=>o.start+'–'+o.end).join('、'),x.location);
     else if(x.kind==='reschedule')parts.push('原定 '+r.initial.day+' '+(x.old_start||''),'改至 '+(x.new_day||r.initial.day)+' '+x.new_start,'时长 '+x.duration+' 分钟',x.new_location||x.location||'地点不变');
     else parts.push(r.initial.day+' '+x.start,'时长 '+x.duration+' 分钟',x.location);
     return parts.join('　');
   });
 }
 return {solve,verify,inspectPair,shortcuts,describe,validEvents,reviewLanguage};
});
