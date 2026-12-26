(function(root){
 'use strict';
 const escape=x=>String(x).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r\n|\r|\n/g,'\\n');
 const fold=line=>{
   const encoder=new TextEncoder();let result='',current='',bytes=0;
   for(const ch of line){
     const n=encoder.encode(ch).length;
     if(bytes+n>75){result+=current+'\r\n';current=' ';bytes=1}
     current+=ch;bytes+=n;
   }
   return result+current;
 };
 const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
 const utc=str=>stamp(str.replace(' ','T')+':00+08:00');
 function render(p,now=new Date()){
   if(!p||!Array.isArray(p.events)||!p.events.length)return null;
   if(!/^T-[0-9a-z]+$/.test(p.id))throw Error('无效题号');
   const source=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BenchmarkLab//Phone GUI v0.2//ZH','CALSCALE:GREGORIAN'];
   for(const [i,e] of p.events.entries()){
     source.push('BEGIN:VEVENT','UID:'+p.id+'-'+(i+1)+'@benchlab.invalid','DTSTAMP:'+stamp(now),'DTSTART:'+utc(e.start),'DTEND:'+utc(e.end),
       'SUMMARY:'+escape(e.title),'LOCATION:'+escape(e.location),'TRANSP:OPAQUE','END:VEVENT');
   }
   source.push('END:VCALENDAR');
   return source.map(fold).join('\r\n')+'\r\n';
 }
 function guide(p){
   return ['手机预置材料　'+p.id,'任务日　'+p.day+'　设备时区　Asia/Shanghai',
    p.events.length?'可导入同名 ICS，或按下列内容逐条创建。核对导入后的时间和事件编号。':'请确认隔离测试日历为空，本题无须导入事件。',
    ...p.events.map(e=>'［'+e.id+'］'+e.title+'　'+e.start+' 至 '+e.end+'　'+e.location),
    '按所列顺序准备以下通知，正文里的发布时间是题目条件。',
    ...p.notices_in_display_order,'复位说明　'+p.reset].join('\r\n')+'\r\n';
 }
 const api={render,guide};
 if(typeof module==='object')module.exports=api;
 root.PhoneFixtures=api;
})(globalThis);
