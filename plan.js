(()=>{
'use strict'
const $=s=>document.querySelector(s)
const lab='WeaveLab 智能服务创新创业实验室'
const levels=['L1 品牌宣传','L2 人才招募','L3 成员培养','L4 项目实践','L5 合作与成果转化']
const sizes=[['微型','1–2 人','1–2 天'],['小型','2–4 人','3–5 天'],['中型','4–6 人','1–2 周'],['大型','7–12 人','3–4 周'],['旗舰','13 人以上','6–8 周']]
// Each model describes one interaction and the resources needed to reproduce it on campus.
const patterns=[
['AI 校园服务体验日','开放体验展',0,100,'校内开放日展厅','首次接触 AI 的师生','把单向介绍拆成几个能亲自上手的体验点，让路过的人先完成一件小事。','2 小时','布置问路、查课和办事指南三个体验站，每站准备一张任务卡。','观众任选一站完成任务，讲解员只在卡住时提示，并记录原因。','让参与者投票选出最想继续使用的服务，留下预约体验的入口。','任务卡',1,'展板与指引',180,'体验设备调试',80],
['一杯咖啡的 AI 微故事','品牌联动快闪',4,60,'校园咖啡店','校园商户代表、产品组和学生顾客','把一次生成体验放进取餐等候时间，让合作方观察它对服务流程的影响。','2 小时','邀请一家商户试跑，约定客流高峰时停用，准备纸质取餐卡。','顾客自愿选三个关键词生成短句，店员记录额外等候时间。','向店主展示使用次数与排队变化，协商下一轮试用时段。','杯套与故事卡',2,'桌牌与样张',60,'模型调用预留',60],
['五分钟校园产品试用市集','原型试用市集',3,80,'教学楼共享大厅','学生开发团队与目标用户','让陌生用户在五分钟内独立完成任务，用卡住的步骤决定产品改哪里。','半天','每组带一个可运行原型，写清一个用户任务和成功条件。','用户轮换摊位，开发者不代操作，只记录完成时间和失败步骤。','各组现场修正一个高频问题，再请新用户复测。','试用记录卡',1,'摊位标识',120,'网络与测试耗材',100],
['我的专业怎么用 AI','跨专业主题征集',1,40,'线上征集与研讨室','有专业实践经验的学生和项目负责人','用专业里的具体难题发起征集，从解决步骤中识别选题、设计与开发能力。','征集 7 天，展示 90 分钟','发布项目缺口，邀请同学提交一项专业任务及使用 AI 前后的结果。','按专业交叉互评，要求作者现场复现最关键的一步。','项目负责人按技能选人，发出可在一周内完成的试做任务。','作品评审单',1,'成果展示板',80,'演示资源',40],
['带着半成品找队友','项目招募与共创',1,36,'创客空间','项目发起人和希望加入团队的同学','允许未完成的作品登台，用真实卡点让潜在队友判断能否补上缺口。','2 小时','发起人各用一分钟演示当前进度，贴出要解决的问题和空缺角色。','同学按兴趣换桌，与发起人一起完成一次小改动。','双方确定分工，约好下一次协作时间和第一份交付物。','技能贴纸',2,'招募看板',60,'共创材料',80],
['一人一招 AI 交换局','同伴技能工作坊',2,30,'实验室研讨室','新老成员及有工具经验的同学','每位成员既教一次也学一次，换题复现能检验对方是否真的掌握。','90 分钟','成员带一份脱敏样例，按写作、设计和编程分桌。','两人换位操作，先演示再换一份输入让对方独立完成。','每桌提交一张步骤卡，交给第三人复现并修订。','步骤卡',1,'桌签与白板笔',30,'模型调用预留',60],
['同一段校园故事的多种拍法','AI 短片创作营',2,48,'多媒体教室','对影像创作感兴趣的实验室成员','统一故事开头和片长，让不同组的镜头选择、提示词和修改过程可比较。','半天','发放同一段校园故事和可用素材，每组画出三格分镜。','轮换导演、生成和剪辑角色，完成一段 30 秒短片。','集中放映，成员逐个解释一次修改并提交前后版本。','分镜纸',1,'放映与线材',80,'视频生成额度',360],
['校园音乐服务黑客松','限时产品开发赛',3,72,'机房与排练室','音乐社成员、设计与开发同学','由实际使用者出题和验收，把竞赛成果留给校园社团继续试用。','2 天','音乐社提供获授权的排练材料，约定标记难练片段的验收任务。','每组做出可运行的标记工具，中途邀请社员试用一次。','交换设备盲测并演示修订版本，指定赛后维护人。','胸卡及资料',3,'赛场物料',200,'算力与测试额度',500],
['理想校园服务互动墙','参与式需求调研',0,120,'图书馆入口大厅','在校师生与校园服务项目组','让每个人在同一面墙上留下选择，用不断变化的图案吸引下一位参与者。','3 小时','按办事、学习和生活划分展板，给每个场景写一道选择题。','参与者贴点投票，再写下一次真实经历，志愿者匿名归类。','公布票数最高的三项问题，邀请投票者报名原型体验。','便签与贴点',1,'展板与支架',160,'笔具及胶带',40],
['AI 猜图与找茬挑战','互动破冰赛',0,20,'实验室开放区','首次到访实验室的同学','先看图猜提示词，再找图中错误，用即时揭晓和小组得分降低参与门槛。','45 分钟','主持人用已有投影展示三张生成图，分队说明得分规则。','每队猜中一个关键元素得一分，指出错误并说出理由再得一分。','同分队挑战趣味翻译，主持人揭晓答案并演示实验室项目。','电子题卡',0,'自备投影',0,'已有工具额度',0]
]
const reasons=[
 '体验站的首要任务是让第一次接触实验室的师生完成一次操作。','咖啡店提供真实服务场景，关键看试用能否延续到活动之后。','摊位承担用户测试任务，开发组要根据实际操作结果修改原型。','投稿让候选人的能力可见，征集结束后还要完成岗位匹配。','半成品暴露了团队的技能缺口，现场协作可以验证人选是否合适。','交换技巧之后要换题复现，才能判断成员能否独立操作。','评价重点是成员能否独立修改和复现短片制作流程。','音乐社能否在排练中使用原型，决定开发任务是否通过验收。','互动墙吸引新同学第一次参与，也让他们知道实验室研究哪些需求。','猜图让没用过生成工具的同学也能参加，适合开放日首次体验。'
]
const rules=[/猜图|找茬|小游戏|破冰|猜提示词|猜谜/,/互动墙|贴纸墙|装置|投票墙|心愿墙/,/黑客松|hackathon|编程马拉松/i,/短片|短电影|视频创作|分镜|影像/,/半成品|招募|招新|组队|找队友/,/交换局|共学|技能|训练营|工作坊/,/咖啡|品牌联动|联名|商户|快闪店/,/征集|征稿|投稿|命题赛/,/路演|试用|市集|demo|原型/i,/开放日|体验展|展览/]
const ruleIds=[9,8,7,6,4,5,1,3,2,0]
function choose(c){
 if(/^p[0-9]$/.test(c.id))return +c.id.slice(1)
 for(const s of [c.title,c.text||'']){
  const i=rules.findIndex(r=>r.test(s))
  if(i>=0)return ruleIds[i]
 }
 return [0,3,5,2][c.group]??0
}
function brief(value,max=52){
 const s=String(value||'').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim()
 return Array.from(s).length<=max?s:Array.from(s).slice(0,max-1).join('')+'…'
}
const targets=[
 ['让首次到场者理解 WeaveLab 能解决的校园问题，愿意再参加一次活动。','出口设置首次到场登记和后续体验预约，按人去重。','宣传组','签到汇总、预约记录和可公开素材',n=>'现场至少 '+Math.ceil(n*.5)+' 人首次到场，7 天内至少 '+Math.ceil(n*.2)+' 人预约下一场体验。'],
 ['用真实任务观察能力，为实验室项目组找到能持续协作的成员。','请有意加入的同学提交试做成果，由项目组按岗位要求核验。','招募组','岗位匹配表、试做成果和入组记录',n=>'至少 '+Math.ceil(n*.25)+' 人通过试做。第 30 天仍在参与的人数占同批入组人数的比例达到 70%。'],
 ['让成员从跟着示范操作，进阶到能独立交付一项任务。','换一道未见过的题，让每人独立完成，并由同伴复核。','培训组','个人作品、操作指南和复核表',n=>'至少 '+Math.ceil(n*.8)+' 人能独立完成任务，7 天后抽查 2 份作品能否按指南复现。'],
 ['把真实服务需求做成能交给用户操作、测试和改进的 AI 原型。','目标用户独立操作，项目组按预先约定的完成条件验收。','项目组','原型链接、用户测试表和迭代计划',n=>'至少 '+Math.max(1,Math.floor(n/24))+' 个原型通过用户测试，14 天内至少 1 个项目完成复测。'],
 ['让合作单位为实验室产品提供真实试用场景，明确后续支持和维护责任。','邀请合作方确认试用周期、支持资源、责任人和回访时间。','合作组','试用确认单、使用记录和回访纪要',n=>'7 天内至少 1 家单位提供试用条件，30 天后至少 1 家单位仍在使用产品。']
]
const html=`<dialog id="analysis" aria-labelledby="plan-head">
<div class="bar"><h2 id="plan-head">分析参考</h2><button id="plan-close" type="button">关闭</button></div>
<form id="proposal">
<div class="wl-body">
<div class="wl-brand">WeaveLab 智能服务创新创业实验室</div>
<h3 id="wl-source"></h3>
<p id="wl-mode"></p>
<div class="wl-grid">
<label>活动名称<input id="wl-name" required maxlength="46"></label>
<label>活动类型<input id="wl-type" required maxlength="36"></label>
<label>主要目标<select id="wl-level"></select></label>
<label>参与人数（不含工作人员）<input id="wl-n" type="number" required min="8" max="500" step="1"></label>
</div>
<p class="wl-hint" id="wl-scale"></p>
<h4>活动预算 <span id="wl-sum" aria-live="polite"></span></h4>
<div class="wl-grid wl-budget">
<label>预算上限（元）<input id="wl-budget" type="number" inputmode="decimal" min="0" step="0.01" max="99999999" placeholder="选填，留空按明细估算"></label>
<output id="wl-balance" aria-live="polite"></output>
</div>
<div class="wl-costs"></div>
<p class="wl-hint">按校内免费场地、自备设备和志愿人手估算。单价与固定费用可修改，实际支出以询价和审批为准。</p>
<h4>活动定位与目的</h4>
<p id="wl-goal"></p><p id="wl-why"></p>
<h4>建议流程</h4>
<ol id="wl-steps"></ol>

<h4>验收与跟进</h4>
<p id="wl-check"></p>
<p id="wl-output"></p>
<p class="wl-hint">按 WeaveLab 五级目标和提案分配指南生成。主要目标按预期成果确定，规模按参与人数计算。</p>
</div>
<div class="wl-foot"><span id="wl-feedback" role="status">下载后可用 Word 编辑</span><button type="submit" class="primary">一键生成草案（Word）</button></div>
</form></dialog>`
document.body.insertAdjacentHTML('beforeend',html)
const dlg=$('#analysis'),form=$('#proposal'),level=$('#wl-level'),people=$('#wl-n')
levels.forEach((t,i)=>level.add(new Option(t,i)))
$('#plan-close').onclick=()=>dlg.close()
let model,src,kind,steps,topicText
function update(){
 const n=+people.value,j=+level.value,group=sizes[n<=20?0:n<=40?1:n<=60?2:n<=120?3:4]
 const [size,staff,prep]=group,[purpose,finish,owner,keep,metric]=targets[j]
 const costs=[...form.querySelectorAll('.wl-costs input')].map((v,i)=>({item:model[11+2*i],qty:i===0?n:1,unit:i===0?'人':'项',cost:+v.value}))
 const cents=costs.reduce((sum,r)=>sum+r.qty*Math.round(r.cost*100),0)
 const total=cents/100,limit=$('#wl-budget'),budget=limit.value===''?null:Math.round(+limit.value*100)/100
 const gap=budget===null?null:(Math.round(budget*100)-cents)/100
 const average=n>0?Math.round(cents/n)/100:0
 const status=gap===null?'':gap<0?'超出预算 '+(-gap)+' 元':gap>0?'剩余额度 '+gap+' 元':'与预算持平'
 const schedule=steps.slice()
 schedule[2]+=' '+finish
 const reason=/^p\d$/.test(src.id)&&j===model[2]?reasons[kind]:'本次'+$('#wl-type').value.trim()+'优先看'+['首次参与和后续预约','岗位匹配和入组留存','成员独立完成任务的能力','原型能否通过用户测试','合作方是否落实试用并持续使用'][j]+'。'
 const plan={reason,title:$('#wl-name').value.trim(),kind:$('#wl-type').value.trim(),level:levels[j],n,size,staff,prep,venue:model[4],duration:model[7],mode:topicText,
 audience:model[5],purpose,owner,keep,metric:metric(n),costs,total,budget,average,status,schedule,source:src.title,caseId:src.id,cover:src.images?.[0],url:src.url}
 $('#wl-scale').textContent=size+'活动，建议安排 '+staff+' 执行，筹备期 '+prep+'。'
 $('#wl-goal').textContent='面向'+plan.audience+'，在'+plan.venue+'开展，预计用时 '+plan.duration+'。'+purpose
 $('#wl-why').textContent=levels[j]+'。'+reason
 $('#wl-steps').replaceChildren(...schedule.map(t=>{const li=document.createElement('li');li.textContent=t;return li}))
 $('#wl-check').textContent=plan.metric
 $('#wl-output').textContent='建议由'+owner+'负责人跟进，归档'+keep+'。'
 const ready=people.validity.valid&&limit.validity.valid&&[...form.querySelectorAll('.wl-costs input')].every(v=>v.validity.valid)
 $('#wl-sum').textContent=ready?'预计 '+total+' 元':'请检查输入'
 const balance=$('#wl-balance')
 balance.classList.toggle('over',ready&&gap!==null&&gap<0)
 balance.textContent=ready?['人均 '+average+' 元',status].filter(Boolean).join('，'):'请检查人数和金额，费用最多保留两位小数。'
 return plan
}
function preview(c){
 src=c;kind=choose(c);model=patterns[kind]
 const original=/^p\d$/.test(c.id),name=brief(c.title,19)

 const selected=c.goals||[]
 if(!original){
  const signal=c.title+' '+(c.text||'')
  if(kind===1&&!/咖啡|饮品|奶茶/.test(signal))model=['校园服务联合试点','合作体验日',4,40,'合作方服务点','合作方代表与目标用户','把服务放进真实使用场景，验证它能否减轻一项重复工作。', '半天','与合作方确定一项服务任务及完成标准。','由真实用户完成体验，记录耗时和困难。','比较试用前后的差异，约定试点计划。','反馈单',1,'现场标识',60,'试用资源',80]
  if(kind===7&&!/音乐|排练|音频/.test(signal))model=['校园开发挑战','限时产品开发赛',3,72,'计算机教室','跨专业开发队与需求方','由需求方出题，参赛队限时开发并交给目标用户验证。','2 天','需求方说明痛点和验收任务，跨专业组队。','完成可运行原型并邀请真实用户试用。','现场复测修改结果，向需求方提交后续迭代计划。','任务材料',3,'赛场物料',200,'算力与测试额度',500]
  if(kind===0)model=[...model.slice(0,8),'设置三个任务展位，每站提供一张上手卡。',...model.slice(9)]
  if(kind===9&&!/猜图|找茬|提示词/.test(signal))model=['新生破冰挑战','互动破冰赛',0,20,'实验室开放区','初次参加的同学','让新同学先完成一轮简单挑战，再介绍背后的技术。','45 分钟','主持人讲解规则并示范一轮。','分队完成两轮挑战，由同伴按任务完成情况计分。','公布评分和解法，邀请感兴趣的同学加入体验。','电子任务卡',0,'自备设备',0,'已有工具额度',0]
 }
 const [title,type,defaultGoal,n,venue,audience,reason,duration,a,b,d]=model
 level.value=String(selected.length&&!selected.includes(defaultGoal)?selected[0]:defaultGoal)
 people.value=n;$('#wl-budget').value=''
 $('#wl-source').textContent='参考「'+brief(c.title,50)+'」'
 $('#wl-name').value=original?title:'校园实践：'+name
 $('#wl-type').value=type
 topicText=original?reason:(c.text?'案例线索：'+brief(c.text,43)+' ':'')+'可借鉴'+type+'的做法。'+reason
 $('#wl-mode').textContent=topicText
 steps=[a,b,d]
 if(!original){
  const theme=brief(c.title,20)
  const match=rules.some(rx=>rx.test(c.title+' '+(c.text||'')))
  if(!match){
   steps=[
    ['围绕「'+theme+'」设置体验点，写出一个五分钟内能完成的任务。','参与者轮流体验，在展板标出最费力的步骤和改进建议。','主持人归纳三个关键问题，邀请参与者回访。'],
    ['围绕「'+theme+'」发布校园征集题，明确作品格式和使用授权。','分组展示作品，评委按实用性和可复现性点评。','整理可公开成果，与发起方商定展示和跟进方式。'],
    ['围绕「'+theme+'」征集问题，按经验互补原则分桌。','每桌共同完成一份解决样例，再换组试用。','各桌说明一次失败和改法，约定复盘日期。'],
    ['围绕「'+theme+'」确定用户和验收任务，每组交一份可操作原型。','邀请真实用户独立试用，记录成功与失败步骤。','按反馈修改并复测，明确版本负责人。']
   ][c.group]||steps
  }else steps[0]='以「'+theme+'」为题，'+a
  if(c.use&&c.use.trim())steps[1]=brief(c.use,65)
 }
 const rates=$('.wl-costs');rates.replaceChildren()
 for(let i=0;i<3;i++){
  const label=document.createElement('label'),v=document.createElement('input')
  label.textContent=model[11+2*i]+(i===0?'（元/人）':'（元）')
  v.type='number';v.min='0';v.max='100000';v.step='0.01';v.inputMode='decimal';v.required=true;v.value=model[12+2*i]
  label.append(v);rates.append(label)
 }
 $('#wl-feedback').textContent='下载后可用 Word 编辑'
 update();dlg.showModal();dlg.scrollTop=0
}
window.openActivityPlan=preview
form.oninput=update
let wordLib
function getWord(){
 if(!wordLib)wordLib=new Promise((ok,fail)=>{
  const script=document.createElement('script');script.src='word-docx.js'
  script.onload=()=>window.docx?ok(window.docx):fail(Error('docx'))
  script.onerror=fail;document.head.append(script)
 })
 return wordLib
}
async function word(p){
 const {Document,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,HeadingLevel,TableLayoutType,BorderStyle,ExternalHyperlink,AlignmentType,VerticalAlign,Packer}=await getWord()
 const font={ascii:'Times New Roman',hAnsi:'Times New Roman',eastAsia:'宋体'}
 const run=(t,extra={})=>new TextRun({text:String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''),font,size:23,...extra})
 const paragraph=(children,props={})=>new Paragraph({spacing:{after:65,line:270},children,...props})
 const para=t=>paragraph([run(t)])
 const heading=t=>paragraph([run(t,{bold:true,size:28,color:'164940'})],{heading:HeadingLevel.HEADING_1,spacing:{before:110,after:70},keepNext:true})
 const border={style:BorderStyle.SINGLE,size:4,color:'C7D8D4'}
 function table(rows,widths,head){
  return new Table({width:{size:9360,type:WidthType.DXA},layout:TableLayoutType.FIXED,columnWidths:widths,
   borders:Object.fromEntries(['top','bottom','left','right','insideVertical','insideHorizontal'].map(k=>[k,border])),
   rows:rows.map((row,i)=>new TableRow({cantSplit:true,tableHeader:head&&i===0,children:row.map((t,k)=>{
    const label=head?i===0:k%2===0
    return new TableCell({width:{size:widths[k],type:WidthType.DXA},verticalAlign:VerticalAlign.CENTER,
     margins:{top:55,bottom:55,left:100,right:100},shading:{fill:label?'E3F0ED':'FFFFFF'},
     children:[paragraph([run(t,{size:22,bold:label,color:label?'164940':'182826'})],{alignment:head&&k>0?AlignmentType.RIGHT:AlignmentType.LEFT,spacing:{after:0,line:260}})]})
   })}))
  })
 }
 const source=run('参考案例《'+brief(p.source,45)+'》',{size:20,color:'17665E'})
 const link=p.url&&/^https?:\/\//i.test(p.url)?new ExternalHyperlink({link:p.url,children:[source]}):source
 const children=[
 paragraph([run(lab+'　活动立项草案',{size:21,bold:true,color:'17665E'})]),
 paragraph([run(p.title,{size:36,bold:true,color:'162C32'})],{heading:HeadingLevel.TITLE,spacing:{before:45,after:90},keepNext:true}),
 table([['活动类型',p.kind,'主要目标',p.level],['参与人数',p.n+' 人（'+p.size+'）','执行人员',p.staff],['建议场地',p.venue,'活动时长',p.duration],['筹备周期',p.prep,'预算估算',p.total+' 元']],[1360,3400,1360,3240],false),
 heading('活动定位与目的'),para('面向'+p.audience+'。'+p.purpose),
 paragraph([link]),para(p.mode),para(p.reason),heading('举办流程'),
 ...p.schedule.map((s,i)=>paragraph([run(['准备　','现场　','收尾　'][i],{bold:true,color:'17665E'}),run(s)])),
 heading('活动预算'),
 table([['支出项目','数量','单价（元）','小计（元）'],...p.costs.map(r=>[r.item,r.qty+' '+r.unit,r.cost,Math.round(r.cost*100)*r.qty/100])],[3360,1700,2120,2180],true),
 paragraph([run('预计合计 '+p.total+' 元，人均 '+p.average+' 元。'+(p.budget===null?'':'预算上限 '+p.budget+' 元，'+p.status+'。'),{bold:true,size:22})]),
 paragraph([run('按场地免费、设备自备、志愿人手估算，实际支出以询价和审批为准。',{size:20})],{spacing:{before:60,after:55}}),
 heading('验收与跟进'),para(p.metric),para('建议由'+p.owner+'负责人跟进，归档'+p.keep+'。'),
 paragraph([run('活动日期　____________　　 执行负责人　____________　　 复盘日期　____________',{size:20,color:'4C6261'})],{spacing:{before:100,after:0}})
 ]
 const doc=new Document({creator:'WeaveLab',title:p.title+'活动草案',styles:{default:{document:{run:{font,size:23},paragraph:{spacing:{after:65,line:270}}}}},sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:1120,bottom:1100,left:1440,right:1440}}},children}]})
 return Packer.toBlob(doc)
}
form.onsubmit=async e=>{
 e.preventDefault()
 const btn=form.querySelector('button[type=submit]'),feedback=$('#wl-feedback')
 if(!form.reportValidity())return
 const plan=update()
 if(!plan.title||!plan.kind){feedback.textContent='请填写活动名称和类型。';return}
 btn.disabled=true;feedback.textContent='正在生成 Word…'
 try{
  const blob=await word(plan)
  const href=URL.createObjectURL(blob),a=document.createElement('a')
  a.download='WeaveLab-'+plan.title.replace(/[\\/:*?"<>|]/g,'')+'-活动草案.docx'
  let stored=false
  try{await window.saveActivityWord(blob,a.download,plan);stored=true}catch(err){console.warn('草案未归档',err)}
  a.href=href;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(href),60000)
  if(stored){
   const go=document.createElement('button')
   go.id='goto-words';go.type='button';go.textContent='查看我的草案'
   go.onclick=()=>{
    dlg.close()
    $('#mine').click()
    $('#word-import').focus({preventScroll:true})
    $('#word-import').closest('.my-subhead').scrollIntoView({block:'center',behavior:'instant'})
   }
   feedback.replaceChildren('已自动保存 ',go)
  }else feedback.textContent='已发起下载，但未归档。请检查本机空间后添加文件。'
 }catch(err){console.error(err);wordLib=null;feedback.textContent='生成失败，请检查网络后重试。'}
 finally{btn.disabled=false}
}
})()
