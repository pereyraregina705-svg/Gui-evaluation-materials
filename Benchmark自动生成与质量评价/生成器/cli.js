'use strict';
const fs=require('node:fs'),path=require('node:path'),G=require('./generator'),S=require('./studio'),Q=require('./audit');
function corpus(){
 const content=fs.readFileSync(path.join(__dirname,'reference_index.js'),'utf8');
 return JSON.parse(content.slice(content.indexOf('=')+1).replace(/;\s*$/,''));
}
const F=require('./fixtures');
const methods={A:'A_template',B:'B_llm_direct',C:'C_retrieval_device'};
function save(dir,b){
 fs.mkdirSync(dir,{recursive:true});
 const dest=path.join(dir,'按题预置');fs.mkdirSync(dest,{recursive:true});
 for(const p of b.setup){fs.writeFileSync(path.join(dest,p.id+'.txt'),F.guide(p));const ics=F.render(p,b.report.generated_at);if(ics)fs.writeFileSync(path.join(dest,p.id+'.ics'),ics)}
 for(const [file,rows] of Object.entries({'受测端':b.publicRows,'预置端':b.setup,'盲审题本':b.blind,'判分端':b.privateRows,'空白观测':b.observations}))fs.writeFileSync(path.join(dir,'手机日历模板基线'.replace('模板基线',b.report.method===methods.A?'模板基线':b.report.method[0]+'组')+'_'+file+'.jsonl'),S.lines(rows));
 fs.writeFileSync(path.join(dir,(b.report.method===methods.A?'手机日历模板基线':'手机日历'+b.report.method[0]+'组')+'_质量预检.json'),JSON.stringify(b.report,null,2)+'\n');
}
async function requestLocal(model,text,seed,transport=globalThis.fetch){
 if(!model||/:cloud$|-cloud$/i.test(model))throw Error('请指定已下载的本地模型名称。');
 const result=await transport('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
 body:JSON.stringify({model,stream:false,format:'json',options:{seed,temperature:0.2,num_ctx:8192,num_predict:3200},messages:[{role:'user',content:text}]}),signal:AbortSignal.timeout(180000)});
 if(!result.ok)throw Error('本地模型服务返回 HTTP '+result.status);
 const answer=await result.json();
 if(typeof answer.message?.content!=='string'||!answer.message.content.trim())throw Error('模型未返回有效内容');
 return {text:answer.message.content,model:answer.model,prompt_tokens:answer.prompt_eval_count??null,output_tokens:answer.eval_count??null,done_reason:answer.done_reason||null};
}
async function runModel(method,opts,dir,transport){
 const rows=[],log=[];
 for(const [i,id] of opts.ids.entries()){
   const one={...opts,ids:[id],seed:opts.seed+i,source:'local_ollama'},prompt=S.prompt(method,one);
   const record={id,method,seed:one.seed,model:opts.model,static_ok:false,elapsed_ms:null,fee:null};
   const start=Date.now();
   fs.writeFileSync(path.join(dir,id+'_prompt.json'),prompt);
   try{
     const answer=await requestLocal(opts.model,prompt,one.seed,transport);
     fs.writeFileSync(path.join(dir,id+'_raw.json'),JSON.stringify(answer,null,2));
     record.input_tokens=answer.prompt_tokens;record.output_tokens=answer.output_tokens;
     const b=S.importRows(answer.text,method,{...one,model:answer.model||opts.model});
     record.static_ok=true;rows.push(...b.privateRows);
   }catch(e){record.reason=e.message;if(e.cause?.code==='ECONNREFUSED')record.reason='没有可连接的本地模型服务'}
   record.elapsed_ms=Date.now()-start;log.push(record);
   fs.writeFileSync(path.join(dir,'生成日志.json'),JSON.stringify({planned:opts.ids.length*2,static_candidates:rows.length,attempts:log},null,2));
   if(record.reason==='没有可连接的本地模型服务')break;
 }
 if(rows.length){
  const accepted=[...new Set(rows.map(x=>x.requirement_id))];
  const b=S.compile(rows,{...opts,method,ids:accepted,referencesCount:opts.corpus.length});
  b.report.planned_task_count=opts.ids.length*2;b.report.accepted_requirement_ids=accepted;save(dir,b);
 }
 return {planned:opts.ids.length*2,static_candidates:rows.length,log};
}
async function main(){
 const {values:v}=require('node:util').parseArgs({options:Object.fromEntries(['method','ids','seed','day','out','env','model','input','private','observations'].map(s=>[s,{type:'string'}]).concat([['prompts',{type:'boolean'}]]))});
 const method=methods[v.method||'A'],settings=v.env?JSON.parse(fs.readFileSync(v.env,'utf8').replace(/^\uFEFF/,'')):{};
 const ids=v.ids?v.ids.split(',').map(x=>x.trim()):G.SPECS.map(x=>x.id);
 if(!method||new Set(ids).size!==ids.length||ids.some(id=>!G.SPECS.some(s=>s.id===id)))throw Error('请检查 A/B/C 和需求编号');
 if(v.day&&method!==methods.A)throw Error('自选日期仅适用于模板方法');
 const opts={ids,day:v.day||null,environment:S.trimEnv(settings.environment||{}),evidence:settings.evidence||[],seed:Number(v.seed||42),model:v.model||'',corpus:corpus()};
 if(!Number.isSafeInteger(opts.seed)||Math.abs(opts.seed)>1e9)throw Error('请使用正负十亿以内的整数种子');
 if(v.private&&v.observations){
   const read=file=>S.parse(fs.readFileSync(file,'utf8'));const rows=read(v.private);
   const checked=Q.verify(rows,rows[0]?.generator_method);
   if(!checked.ok)throw Error(checked.errors.join('\n'));
   console.log(JSON.stringify(S.evaluate(rows,read(v.observations)),null,2));return;
 }
 if(method!==methods.A&&!v.prompts&&!v.input&&!opts.model)throw Error('B/C 需要 --model 本地模型名，或 --input 已生成文件，或 --prompts');
 const root=path.resolve(v.out||'runs');fs.mkdirSync(root,{recursive:true});
 const dir=fs.mkdtempSync(path.join(root,method[0]+'-'));
 if(v.prompts){
   for(const id of ids)fs.writeFileSync(path.join(dir,id+'_prompt.json'),S.prompt(method,{...opts,ids:[id]}));
   console.log('已生成 '+ids.length+' 份模型提示词，位于 '+dir);return;
 }
 if(v.input&&method===methods.A)throw Error('导入模型回答请指定 B 或 C');
 if(method===methods.A||v.input){
    const b=v.input?S.importRows(fs.readFileSync(v.input,'utf8'),method,opts):S.generate(opts);
    save(dir,b);console.log('静态通过 '+b.report.task_count+' 道。输出目录 '+dir);return;
 }
 const result=await runModel(method,opts,dir);console.log('计划 '+result.planned+' 道，静态通过 '+result.static_candidates+' 道。详情见 '+dir);
 if(result.static_candidates!==result.planned)process.exitCode=2;
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={corpus,save,requestLocal,runModel,methods};
