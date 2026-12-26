(()=>{
 'use strict';
 const S=window.PhoneStudio,G=window.PhoneGuiBenchmark,Q=window.DatasetReview;
 const $=id=>document.getElementById(id),escape=v=>String(v).replace(/[&<>"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
 let output=null;
 function clear(){output=null;$('reviewSummary').textContent='';$('reviewDetails').innerHTML='';$('reviewExport').disabled=true}
 function examine(){
   clear();
   try{
     const data=S.parse($('reviewInput').value),r=Q.audit(data);output=r;
     $('reviewSummary').textContent=r.task_count+' 题，覆盖 '+r.unique_requirements+'/'+r.registered_requirements+' 项日程需求。常规判分自检通过 '+r.smoke_passed_pairs+'/'+r.pair_count+' 组，独立复核通过 '+r.pass_pairs+'/'+r.pair_count+' 组，退回 '+r.rejected_pairs+' 组。';
     $('reviewDetails').innerHTML=r.results.map(x=>'<div class="gate"><b>'+escape(x.requirement_id)+'　'+escape(x.capability)+'</b><span class="tag '+(x.pass?'good':'warn')+'">'+escape(x.pass?x.decision:x.problems.join(' / '))+'</span></div>').join('');
     $('reviewExport').disabled=false;
   }catch(e){$('reviewSummary').textContent=e.message}
 }
 $('reviewInput').oninput=clear;
 $('reviewAction').onclick=examine;
 $('reviewPrevious').onclick=()=>{$('reviewInput').value=S.lines(window.PHONE_OLD_CASES);examine()};
 $('reviewFresh').onclick=()=>{$('reviewInput').value=S.lines(S.generate({seed:42}).privateRows);examine()};
 $('reviewFile').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;clear();try{$('reviewInput').value=await f.text();examine()}catch(err){$('reviewSummary').textContent=err.message}};
 $('reviewExport').onclick=()=>{
   if(!output)return;
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json;charset=utf-8'}));
   a.href=url;a.download='日程题库复核.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
 };
 $('reviewDemo').onclick=()=>{$('reviewOpen').open=true;$('reviewPrevious').onclick();$('reviewOpen').scrollIntoView({behavior:'smooth'})};
})();
