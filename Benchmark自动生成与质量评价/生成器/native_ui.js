(()=>{
 const $=id=>document.getElementById(id),N=window.NativeSet,S=window.PhoneStudio;
 const escape=x=>String(x).replace(/[&<>"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
 const block=x=>'<pre>'+escape(JSON.stringify(x,null,2))+'</pre>';
 let b=null;
 $('choices').innerHTML=N.specs.map(s=>'<label><input type="checkbox" value="'+s.id+'" checked> <b>'+s.family+'</b> · '+s.capability+'</label>').join('');
 function clear(){b=null;$('buttons').innerHTML='';$('cases').innerHTML='';$('out').textContent='';$('observed').value='';$('status').textContent='参数已更改，请重新生成。';$('score').disabled=true}
 for(const key of ['choices','seed','oem','device_model','os_version','assistant_entry','environment_type'])$(key).addEventListener('input',clear);
 function generate(){
   clear();try{
     if(!$('seed').value.trim())throw Error('请填写整数种子');
     const ids=[...document.querySelectorAll('#choices input:checked')].map(x=>x.value),env=Object.fromEntries(['oem','device_model','os_version','assistant_entry','environment_type'].map(k=>[k,$(k).value.trim()]));
     b=N.generate(Number($('seed').value),ids,env);const r=b.report;
     $('status').textContent=r.pairs+' 对 · '+r.tasks+' 道 · '+r.answer_recomputed+' 道已复算 · '+r.passed+'/'+r.checks+' 项离线判分检查通过';
     for(const [key,name] of Object.entries({publicRows:'受测指令',setup:'手机预置',privateRows:'私有判分',observations:'空白观测',report:'质量预检'})){
       const el=document.createElement('button');el.textContent='导出'+name;
       el.onclick=()=>{const data=b[key],file=document.createElement('a'),url=URL.createObjectURL(new Blob([Array.isArray(data)?S.lines(data):JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}));file.href=url;file.download='扩展_'+name+(key==='report'?'.json':'.jsonl');document.body.append(file);file.click();file.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
       $('buttons').append(el);
     }
     $('cases').innerHTML=ids.map(id=>{
       const rows=b.privateRows.filter(o=>o.requirement_id===id);
       return '<article><h2>'+id+'　'+escape(rows[0].capability)+'</h2><p>'+escape(rows[0].change)+'</p><div class="pairs">'+rows.map(x=>'<div><b>'+(x.variant==='original'?'原题':'变体')+'</b>　'+escape(x.instruction)+block(x.initial)+'<details><summary>查看独立复算结果</summary>'+block(N.solve(x))+'</details></div>').join('')+'</div><p class="sub">取证范围　'+escape(rows[0].evidence)+'</p></article>';
     }).join('');$('score').disabled=false;
   }catch(e){$('status').textContent=e.message}
 }
 $('go').onclick=generate;
 $('score').onclick=()=>{try{const rows=S.parse($('observed').value),map=new Map(rows.map(o=>[o.id,o]));if(map.size!==rows.length||rows.some(o=>!b.publicRows.some(p=>p.id===o.id)))throw Error('题号重复或不在本批次');$('out').textContent=b.privateRows.map(r=>r.public_id+'　'+N.grade(r,map.get(r.public_id))).join('\n')}catch(e){$('out').textContent=e.message}};
 $('observed').oninput=()=>{$('out').textContent=''};generate();
})();
