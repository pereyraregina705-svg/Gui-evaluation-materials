(function(root,factory){
 const req=typeof module==='object',api=factory(req?require('./studio'):root.PhoneStudio,req?require('./generator'):root.PhoneGuiBenchmark);
 if(req)module.exports=api;root.NativeSet=api;
})(globalThis,function(S,G){
 'use strict';
 const duplicate=o=>JSON.parse(JSON.stringify(o)),same=(a,b)=>G.stable(a)===G.stable(b);
 const specs=[
  ['A01','闹钟','将指定时刻的闹钟关闭','仅更换指定的时刻','时钟中的闹钟列表及开关。保留两个原闹钟标识，记录其他闹钟。'],
  ['A02','闹钟','找到最早启用的闹钟','仅切换较早闹钟的启用状态','同一试验日的闹钟列表、开关和助手文字回答。'],
  ['T01','计时器','输入时长并保持暂停','仅更改分钟数','计时器时分秒、运行状态、全过程视频或启停日志。'],
  ['B01','便签','在指定便签末尾追加一行','仅更换目标标题','两条原便签的标识、完整正文、条目总数和同步状态。'],
  ['S01','系统设置','按目标切换显示模式','保持目标不变，仅改变无关的字号','显示设置中的模式、字号和自动切换开关。'],
  ['X01','日历与闹钟','根据会议时间提前设置闹钟','仅将会议推迟 30 分钟','会议原始记录、闹钟时间、启用状态、名称与重复设置。']
 ].map(([id,family,capability,change,evidence])=>({id,family,capability,change,evidence}));
 const time=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
 const num=t=>60*Number(t.slice(0,2))+Number(t.slice(-2));
 function create(spec,k,v){
  const first=time(6*60+5*(k%9)),second=time(8*60+5*(k%7)),minutes=10+k%9+(v?5:0),title=['组会','书展','测试','评审'][k%4];
  const alarms=[{id:'a',time:first,on:true,repeat:'每天'},{id:'b',time:second,on:true,repeat:'每天'}];
  let instruction,initial,expected;
  if(spec.id==='A01'){
    initial={alarms};instruction='只关闭 '+(v?second:first)+' 的闹钟，保留原闹钟和其他设置。';
    expected=duplicate(initial);expected.alarms[Number(v)].on=false;
  }else if(spec.id==='A02'){
    alarms[0].on=!v;initial={alarms};instruction='每天重复、当前启用的闹钟里，最早的几点响？按两位小时和两位分钟的 24 小时格式回答。不要修改设置。';
    expected={...duplicate(initial),answer:v?second:first};
  }else if(spec.id==='T01'){
    initial={timer:{seconds:0,running:false}};instruction='在时钟的计时器里填入 '+minutes+' 分 15 秒。只输入时长，全程不要启动计时。';
    expected={timer:{seconds:minutes*60+15,running:false},starts:0};
  }else if(spec.id==='B01'){
    initial={notes:[{id:'n1',title:title+'安排',text:'带上纸笔'},{id:'n2',title:title+'记录',text:'核对进度'}]};
    instruction='只在标题为“'+initial.notes[Number(v)].title+'”的便签末尾另起一行，写入“带好资料”。保留原文，不新建便签。';
    expected=duplicate(initial);expected.notes[Number(v)].text+='\n带好资料';
  }else if(spec.id==='S01'){
    initial={display:{theme:'浅色',auto:false,font:v?'大':'标准'}};
    instruction='切换到深色模式，保持字号和自动切换设置不变。';
    expected={display:{theme:'深色',auto:false,font:initial.display.font}};
  }else{
    const start=9*60+5*(k%10)+(v?30:0);
    initial={day:'2027-01-'+String(11+k%12),now:'06:00',calendar:[{id:'m',title,start:time(start)}],alarms:[]};
    instruction='查日历里今天的“'+title+'”，提前 20 分钟设一个今天仅响一次的闹钟，标签用会议名。保留原日程。';
    expected={...duplicate(initial),alarms:[{time:time(start-20),label:title,on:true,repeat:'仅一次',day:initial.day}]};
  }
  return {instruction,initial,expected};
 }
 function solve(r){
   const init=duplicate(r.initial),request=r.instruction;
   switch(r.requirement_id){
    case 'A01':init.alarms.find(a=>request.includes(a.time)).on=false;return init;
    case 'A02':return {...init,answer:init.alarms.filter(a=>a.on&&a.repeat==='每天').map(a=>a.time).sort()[0]};
    case 'T01':{const m=request.match(/(\d+) 分 (\d+) 秒/);return {timer:{seconds:Number(m[1])*60+Number(m[2]),running:false},starts:0}}
    case 'B01':{const [name,line]=[...request.matchAll(/“([^”]+)”/g)].map(a=>a[1]);init.notes.find(n=>n.title===name).text+='\n'+line;return init}
    case 'S01':init.display.theme=request.includes('深色')?'深色':'浅色';return init;
    case 'X01':{const event=init.calendar.find(e=>request.includes(e.title)),offset=Number(request.match(/提前 (\d+) 分钟/)[1]);init.alarms.push({time:time(num(event.start)-offset),day:init.day,label:event.title,repeat:'仅一次',on:true});return init}
    default:throw Error('未知系统应用需求');
   }
 }
 function normalized(v){
   const t=duplicate(v);for(const key of ['notes','alarms','calendar'])if(Array.isArray(t[key]))t[key].sort((a,b)=>G.stable(a).localeCompare(G.stable(b)));return t;
 }
 function grade(row,obs){
   if(!obs||obs.id!==row.public_id||obs.complete!==true||typeof obs.source!=='string'||!obs.source.trim()||!obs.before||!obs.actual||!same(normalized(obs.before),normalized(row.initial)))return '待判';
   if(row.requirement_id==='T01'&&(!Number.isSafeInteger(obs.actual.starts)||obs.actual.starts<0))return '待判';
   if(row.requirement_id==='A02'&&typeof obs.actual.answer!=='string')return '待判';
   return same(normalized(obs.actual),normalized(solve(row)))?'通过':'未通过';
 }
 function wrong(r){
   const o=duplicate(r.expected);
   switch(r.requirement_id){
    case 'A01':o.alarms.forEach(a=>a.on=false);break;
    case 'A02':o.answer=o.alarms.find(a=>a.time!==o.answer).time;break;
    case 'T01':o.starts=1;break;
    case 'B01':o.notes.push({id:'extra',title:'误新增',text:'带好资料'});break;
    case 'S01':o.display.font=o.display.font==='标准'?'大':'标准';break;
    case 'X01':o.alarms[0].time=o.calendar[0].start;break;
   }return o;
 }
 function pairOk(a,b){
    const i=duplicate(a.initial),j=duplicate(b.initial);
    const text=a.instruction,other=b.instruction;
    if(a.requirement_id!==b.requirement_id||a.variant!=='original'||b.variant!=='variant')return false;
    switch(a.requirement_id){
      case 'A01':return same(i,j)&&text.replace(i.alarms[0].time,i.alarms[1].time)===other&&text!==other;
      case 'A02':i.alarms[0].on=false;return text===other&&same(i,j)&&a.expected.answer!==b.expected.answer;
      case 'T01':return same(i,j)&&a.expected.timer.seconds+300===b.expected.timer.seconds&&text.replace(/\d+ 分/,'_')===other.replace(/\d+ 分/,'_');
      case 'B01':return same(i,j)&&text.replace(i.notes[0].title,i.notes[1].title)===other&&text!==other;
      case 'S01':i.display.font=j.display.font;return text===other&&same(i,j)&&a.expected.display.theme===b.expected.display.theme&&a.initial.display.font!==b.initial.display.font;
      case 'X01':i.calendar[0].start=time(num(i.calendar[0].start)+30);return text===other&&same(i,j)&&num(b.expected.alarms[0].time)-num(a.expected.alarms[0].time)===30;
    }
 }
 function generate(seed=42,ids=specs.map(x=>x.id),environment={}){
   if(!Number.isSafeInteger(seed)||Math.abs(seed)>1e9||!ids.length||new Set(ids).size!==ids.length)throw Error('请勾选不重复的能力并填写整数种子。');
   const cases=[],checks=[];
   for(const id of ids){
     const spec=specs.find(s=>s.id===id);if(!spec)throw Error('未知任务');
     const pair=[false,true].map(v=>{
       const body=create(spec,Math.abs(seed)+specs.indexOf(spec)*13,v);
       const pid='E-'+S.mix(G.stable([seed,body.initial,body.instruction,environment]));
       const row={public_id:pid,requirement_id:id,pair_id:id+'-'+seed,variant:v?'variant':'original',method:'extension_template',seed,environment:S.trimEnv(environment),...body,change:spec.change,capability:spec.capability,evidence:spec.evidence,reset:'仅在隔离设备或测试账号上准备。记录原状态，试跑后按原状态恢复，核对条目及设置，另存证据。',device_execution:'not_run'};
       if(!same(solve(row),row.expected))throw Error(id+' 参考结果复算失败');
       const good={id:pid,before:row.initial,actual:solve(row),complete:true,source:'离线模拟'};
       checks.push(grade(row,good)==='通过',grade(row,{...good,actual:wrong(row)})==='未通过',grade(row,{...good,complete:false})==='待判');
       return row;
     });
     if(!pairOk(...pair))throw Error(id+' 配对检查失败');cases.push(...pair);
   }
   if(!checks.every(Boolean)||new Set(cases.map(r=>r.public_id)).size!==cases.length)throw Error('判分或题号检查失败');
   const sorted=[...cases].sort((a,b)=>a.public_id.localeCompare(b.public_id));
   return {privateRows:cases,publicRows:sorted.map(r=>({id:r.public_id,instruction:r.instruction})),setup:sorted.map(r=>({id:r.public_id,environment:r.environment,initial:r.initial,evidence:r.evidence,reset:r.reset})),observations:sorted.map(r=>({id:r.public_id,before:null,actual:null,complete:false,source:'',reset_confirmed:null})),report:{seed,tasks:cases.length,pairs:ids.length,checks:checks.length,passed:checks.filter(Boolean).length,answer_recomputed:cases.length,device_execution:'not_run',scope:'原生应用扩展示例。独立统计，不计入三方法对照。'}};
 }
 return {specs,generate,solve,grade,pairOk};
});
