
'use strict';
/* An in-memory view-model test with a minimal event stub. No browser, network, or UI screenshots. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const attr=(s,k)=>s.match(new RegExp('\\b'+k+'="([^"]*)"'))?.[1]||'';
function view(file){
 const src=read(file),ids=new Map(),downloads=[];
 class NodeStub {
   constructor(tag,attrs=''){
     this.tag=tag;this.id=attr(attrs,'id');this.value=attr(attrs,'value');this.checked=/\bchecked\b/.test(attrs);
     this.hidden=/\bhidden\b/.test(attrs);this.disabled=/\bdisabled\b/.test(attrs);this.children=[];this.listeners={};this._html='';this.textContent='';
   }
   get innerHTML(){return this._html}
   set innerHTML(s){
     this._html=String(s);this.children=[];
     for(const m of this._html.matchAll(/<input\b([^>]*)>/g))this.children.push(new NodeStub('input',m[1]));
     if(this.tag==='select'){const opt=this._html.match(/<option\b([^>]*)>([^<]*)/);this.value=opt?(attr(opt[1],'value')||opt[2]):''}
   }
   append(o){this.children.push(o)}
   remove(){}
   scrollIntoView(){}
   addEventListener(k,fn){this.listeners[k]=fn}
   click(){if(this.disabled)return;if(this.tag==='a')downloads.push(this.download);this.onclick?.({target:this})}
   descendants(){return this.children.flatMap(x=>[x,...x.descendants()])}
 }
 for(const m of src.matchAll(/<([a-z0-9]+)(\s[^>]*?\bid="[^"]+"[^>]*)>/gi)){
   const el=new NodeStub(m[1],m[2]);assert(!ids.has(el.id),'duplicate control '+el.id);ids.set(el.id,el);
   if(el.tag==='select')el.innerHTML=src.slice(m.index+m[0].length).split('</select>')[0];
 }
 const select=k=>{assert(ids.has(k),'missing control '+k);return ids.get(k)};
 const document={body:new NodeStub('body'),createElement:t=>new NodeStub(t),getElementById:select,
   querySelectorAll(q){const [,k,checked]=q.match(/^#(\w+) input(:checked)?$/);return select(k).descendants().filter(n=>n.tag==='input'&&(!checked||n.checked))}};
 const ctx=vm.createContext({document,URL,Blob,TextEncoder,console,structuredClone,setTimeout:f=>f()});
 ctx.window=ctx;
 for(const e of src.matchAll(/<script src="([^"]+)"><\/script>/g))vm.runInContext(read(e[1]),ctx,{filename:e[1]});
 return {select,downloads};
}
const main=view('index.html'),el=main.select;
assert.match(el('resultCount').textContent,/24 道/,el('importStatus').textContent);
el('reviewDemo').click();assert.match(el('reviewSummary').textContent,/退回 4 组/);
el('reviewFresh').click();assert.match(el('reviewSummary').textContent,/退回 0 组/);
el('demo').click();assert.match(el('resultCount').textContent,/6 道/);
el('downloadICS').click();assert(main.downloads[0]?.endsWith('.ics'));
el('observationData').value=read('examples/演示_冲突三组/六条模拟观测.jsonl');el('evaluate').click();
assert.match(el('runOutput').textContent,/通过 4，未通过 1，待判 1/,el('runOutput').textContent);
el('method').value='B_llm_direct';el('method').onchange();assert(el('exportPublic').disabled);
el('makePrompt').click();assert(!JSON.parse(el('promptText').value).references);
el('method').value='C_retrieval_device';el('method').onchange();el('makePrompt').click();assert(JSON.parse(el('promptText').value).references.length>0);
el('modelRows').value='{}';el('importModel').click();assert(el('exportPrivate').disabled);
el('method').value='A_template';el('method').onchange();el('selectNone').click();el('generate').click();assert(el('exportPublic').disabled);
el('needText').value='根据通知找最早空档，避开冲突';el('matchNeed').click();el('generate').click();assert(!el('exportPublic').disabled);
const native=view('原生应用扩展.html');
assert.match(native.select('status').textContent,/12 道/,native.select('status').textContent);
console.log('View-model checks passed: initial roles, historic review, paired sample, ICS, 6 observations, method switch, B/C prompts, invalid import, empty input, query matching, native extension.');
