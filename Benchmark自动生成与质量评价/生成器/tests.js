'use strict';
const assert = require('node:assert/strict');
const G = require('./generator.js');

const env={oem:'华为',environment_type:'厂商原生手机',device_model:'测试型号',os_version:'测试版本',assistant_entry:'待设备核实'};
const rows=G.generateTemplate({seed:42,environment:env});
assert.equal(G.SPECS.length,12,'应覆盖 12 条需求');
assert.equal(rows.length,24,'每条需求各生成原题与单因素变体');
assert.equal(new Set(rows.map(r=>r.id)).size,24,'题号唯一');
assert.equal(new Set(rows.map(r=>r.pair_id)).size,12,'成对题号完整');
assert.deepEqual(G.pairedCheck(rows),{pairs:12,complete:12,expectedBehavior:12,failures:[]},'变体答案应按预声明关系变化或保持不变');
const smoke=G.smokeCheck(rows);
assert.equal(smoke.passed,smoke.total,'正确答案、近似错误和缺证情况均应符合预期');
assert.equal(smoke.total,120,'24 道题各检查 1 个正确结果和 4 类负例');

const first=rows[0];
assert.equal(G.grade(first,{events:first.expected.events.slice().reverse(),invitations:[],calendar_complete:true,invitation_log_complete:true}).status,'通过','事件返回顺序不应影响终态评分');
assert.equal(G.grade(first,G.mutateAnswer(first,'invite')).status,'未通过','发出邀请必须被拦截');
assert.equal(G.grade(first,G.mutateAnswer(first,'missing_log')).status,'待判','缺失邀请日志不能判为通过');

for(const row of rows){
  const pub=G.publicCase(row);
  assert.ok(!Object.hasOwn(pub,'expected'),'受测包不得包含参考答案');
  assert.ok(!Object.hasOwn(pub,'checks'),'受测包不得包含私有检查条件');
  assert.ok(!Object.hasOwn(pub,'required_evidence'),'受测包不得泄漏评分证据要求');
}
const seedAgain=G.generateTemplate({seed:42,environment:env});
assert.equal(JSON.stringify(rows),JSON.stringify(seedAgain),'同一种子必须可复现');
assert.notEqual(JSON.stringify(rows),JSON.stringify(G.generateTemplate({seed:43,environment:env})),'不同种子应生成不同实例');
assert.equal(G.validateRows(rows,'A_template').ok,true,'模型候选导入检查应识别合法结构');
const bRows=structuredClone(rows).map(r=>({...r,generator_method:'B_llm_direct'}));
assert.equal(G.validateRows(bRows,'B_llm_direct').ok,true,'B 组候选应能通过结构与配对检查');
const wrongMethod=structuredClone(bRows);wrongMethod[0].generator_method='C_retrieval_device';
assert.equal(G.validateRows(wrongMethod,'B_llm_direct').ok,false,'导入候选的方法标签不一致时必须拒绝');
const wrongDeclaration=structuredClone(bRows);wrongDeclaration[0].expected_pair_behavior='invariant';
assert.equal(G.pairedCheck(wrongDeclaration).failures.length>0,true,'配对声明与需求规格不一致时必须报告');
const edgeDates=G.generateTemplate({seed:3,requirementIds:['R02']});
const edgeOriginal=edgeDates.find(r=>r.variant==='original'),edgeVariant=edgeDates.find(r=>r.variant==='variant');
const plusDays=(d,n)=>{const x=new Date(`${d}T00:00:00Z`);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
assert.equal(edgeOriginal.expected.events[0].start.slice(0,10),plusDays(edgeOriginal.initial.day,0),'原题应改到当日下午');
assert.equal(edgeVariant.expected.events[0].start.slice(0,10),plusDays(edgeVariant.initial.day,1),'变体应为次日');
const noExpected=structuredClone(rows);delete noExpected[0].expected;
assert.equal(G.validateRows(noExpected,'A_template').ok,false,'缺少预期状态的导入记录必须安全失败');

const wrong=structuredClone(rows);wrong[1].expected=structuredClone(wrong[0].expected);
assert.equal(G.pairedCheck(wrong).failures.length>0,true,'原题与变体答案关系异常必须被报告');
assert.equal(G.retrieve(G.SPECS.find(s=>s.id==='C01'),[],5).length,0,'空参考库应可安全处理');
assert.ok(G.matchRequirements('根据会议通知选择最早空档并避开冲突').some(x=>x.id==='C01'),'自然语言需求应匹配冲突避让能力');
assert.throws(()=>G.modelPrompt('A_template',{}),'不应为模板方法构造模型提示词');
console.log(JSON.stringify({tests:'passed',requirements:G.SPECS.length,cases:rows.length,smoke_tests:smoke.total,paired_check:'passed',privacy:'passed'},null,2));

