(()=>{
'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const groups=all('section[id^="g"]'),goals=all('[id^="l"]>.refs').map(n=>n.parentElement.querySelector('h3').textContent)
const base='https://hkh168.github.io/ai-lab-activity-guide/',manager=location.hostname==='127.0.0.1'&&!!document.querySelector('meta[name="local-key"]')
const form=$('#case-form'),editor=$('#editor'),release=$('#release'),viewer=$('#viewer'),strip=$('.strip')
let editID='',pics=[],temp=[],shared=[],publishing,idx=0,images=[],toastId,processing=false,changed=false
function el(tag,cls='',txt=''){const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=txt;return n}
function link(text,href,cls=''){const a=el('a',cls,text);a.href=href;return a}
function button(text,fn,cls='local-action'){const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
function notify(txt){const n=$('#feedback');n.textContent=txt;n.hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>n.hidden=true,4200)}
function fail(msg){$('.error').textContent=msg}
function extract(s){
 const m=s.trim().match(/https?:\/\/[^\s<>"'，。！？、；【】《》]+/i)
 if(!m)return ''
 try{const u=new URL(m[0].replace(/[)）\],.]+$/,''));if(u.username||u.password)return '';if(u.hostname==='xhslink.com'||u.hostname.endsWith('.xiaohongshu.com'))u.protocol='https:';return u.href}catch{return ''}
}
const dbReady=new Promise((resolve,reject)=>{
 const req=indexedDB.open('ai-guide-entries-v1',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('items',{keyPath:'id'})
 req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
})
async function db(op,value){
 const d=await dbReady
 return new Promise((resolve,reject)=>{const t=d.transaction('items',op==='getAll'?'readonly':'readwrite'),o=t.objectStore('items'),r=op==='getAll'?o.getAll():o[op](value);t.oncomplete=()=>resolve(r.result);t.onabort=t.onerror=()=>reject(t.error)})
}
function valid(c){
 return !!c&&/^case-[a-f0-9]{32}$/.test(c.id)&&typeof c.title==='string'&&c.title.length<=80&&Number.isInteger(c.group)&&c.group>=0&&c.group<4&&
 Array.isArray(c.goals)&&c.goals.every(i=>Number.isInteger(i)&&i>=0&&i<5)&&Number.isFinite(c.created)&&
 ['url','author','text','use','record'].every(k=>typeof c[k]==='string'&&c[k].length<=3200)&&(!c.url||extract(c.url)===c.url)&&Array.isArray(c.images)&&c.images.length>0&&c.images.length<=6&&c.images.every(i=>typeof i==='string'&&/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+={0,2}$/.test(i))
}
function photo(src,alt){const im=el('img','custom-cover');im.alt=alt;im.src=src;return im}
function frame(n){idx=(n+images.length)%images.length;const pic=photo(images[idx],'第 '+(idx+1)+' 张截图');pic.className='';pic.onclick=()=>pic.classList.toggle('native');$('#full-image').replaceChildren(pic);$('#full-image').scrollTo(0,0);$('#frame').textContent=(idx+1)+' / '+images.length;$('#next-shot').hidden=$('#prev-shot').hidden=images.length===1}
function view(c){images=c.images;$('#view-title').textContent=c.title;frame(0);viewer.showModal()}
$('#prev-shot').onclick=()=>frame(idx-1);$('#next-shot').onclick=()=>frame(idx+1)
viewer.onkeydown=e=>{if(e.key==='ArrowLeft')frame(idx-1);if(e.key==='ArrowRight')frame(idx+1)}
function jump(id){const item=document.getElementById(id);if(!item)return;history.replaceState(null,'','#'+id);item.scrollIntoView({block:'start',behavior:'instant'})}
function display(c,local){
 const id=c.id,a=link('','#'+id,'pic added');a.title=c.title;a.setAttribute('aria-label',c.title);a.append(photo(c.images[0],c.title));strip.prepend(a)
 const article=el('article','entry added');article.id=id
 const fig=el('figure'),z=button('',()=>view(c),'zoom')
 z.setAttribute('aria-label','放大'+c.title);z.append(photo(c.images[0],c.title))
 fig.append(z,el('figcaption','',c.images.length+' 张图片，点击放大'))
 const panel=el('div'),h=el('h3','',c.title)
 if(local)h.append(el('span','local-note','仅本机'))
 panel.append(h)
 if(c.author)panel.append(el('div','meta',c.author))
 if(c.text)panel.append(el('p','body-copy',c.text))
 for(const [name,t] of [['校园用法',c.use],['建议记录',c.record]])if(t){const p=el('p','body-copy');p.append(el('strong','',name),t);panel.append(p)}
 const acts=el('div','actions'),ext=link(c.url?'打开原帖':'在小红书搜索这条笔记',c.url||'https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent(c.title)+'&type=51')
 ext.target='_blank';ext.rel='noopener noreferrer'
 acts.append(el('span','',c.goals.map(i=>goals[i]).join('　')),ext);panel.append(acts)
 const ctl=el('div','edit-options')
 ctl.append(button('查看图片',()=>view(c)))
 if(local){
 ctl.append(button('编辑',()=>openEditor(c)),button('发布给所有人',()=>publish(c)),button('删除',async()=>{if(!confirm('从本机删除“'+c.title+'”？'))return;await db('delete',id);temp=temp.filter(x=>x.id!==id);render();notify('已从本机删除')}))
 }else ctl.append(button('复制案例链接',async()=>{const href=base+'#'+id;try{await navigator.clipboard.writeText(href);notify('已复制案例链接')}catch{prompt('复制链接',href)}}))
 panel.append(ctl);article.append(fig,panel);groups[c.group].querySelector('.lead').after(article)
 for(const i of c.goals)$('#l'+(i+1)+' .refs').prepend(link(c.title,'#'+id,'added'))
}
function render(){
 all('.added').forEach(n=>n.remove())
 const ids=new Set(shared.map(c=>c.id))
 const drafts=temp.filter(c=>!ids.has(c.id))
 const items=[...shared,...drafts].sort((a,b)=>a.created-b.created)
 for(const c of items)display(c,!ids.has(c.id))
 $('.tag span').textContent=(10+items.length)+' 条收藏　/　4 类玩法'
 groups.forEach(g=>{$('nav a[href="#'+g.id+'"] span').textContent=g.querySelectorAll('article').length+' 条'})
 if(typeof panel!=='undefined'&&!panel.hidden)renderPosts();if(items.length)$('header + .strip + small').textContent='点击封面查看案例。标有“仅本机”的内容不会随网址分享。'
}
groups.forEach((g,i)=>$('#cgroup').add(new Option(g.querySelector('h2').textContent,String(i))))
goals.forEach((title,i)=>{const l=el('label'),b=el('input');b.type='checkbox';b.value=i;l.append(b,title);$('#targets').append(l)})
function tips(){const u=extract($('#curl').value);$('#link-note').textContent=u?'已识别网址 · '+new URL(u).hostname:$('#curl').value.trim()?'请粘贴含 http:// 或 https:// 的网址。':'不填链接时，按标题在小红书搜索。'}
$('#curl').oninput=tips
$('#curl').addEventListener('change',()=>{const v=$('#curl').value;const u=extract(v);if(!u)return;const name=v.split(/https?:\/\//i)[0].replace(/^\d+\s+/,'').split('发布了一篇笔记')[0].replace(/[，,。!！\s]+$/,'').trim();if(!$('#ctitle').value&&name.length>=3&&name.length<=70&&!/复制|小红书|打开/.test(name))$('#ctitle').value=name;$('#curl').value=u;tips()})
function previews(){
 $('#thumbs').replaceChildren()
 pics.forEach((src,i)=>{const box=el('div'),row=el('div');row.append(i?button('设封面',()=>{pics.unshift(...pics.splice(i,1));changed=true;previews()},''):el('span','','封面'),button('移除',()=>{pics.splice(i,1);changed=true;previews()},''));box.append(photo(src,'截图 '+(i+1)),row);$('#thumbs').append(box)})
 $('#shot-tip').textContent=pics.length?'已选择 '+pics.length+' 张图片':''
}
function openEditor(c){
 form.reset();fail('');editID=c?.id||'';pics=c?[...c.images]:[];changed=false
 $('#ed-title').textContent=c?'编辑本机案例':'添加案例'
 for(const k of ['title','url','author','text','use','record'])$('#c'+k).value=c?.[k]||''
 $('#cgroup').value=String(c?.group??(groups.findIndex(g=>g.getBoundingClientRect().top<=80&&g.getBoundingClientRect().bottom>80)+1||1)-1)
 all('#targets input').forEach((box,i)=>box.checked=c?c.goals.includes(i):false)
 tips();previews();editor.showModal();editor.scrollTop=0
}
$('#add-case').onclick=()=>openEditor()
form.oninput=()=>{changed=true;fail('')}
for(const d of [editor,release,viewer]){
 d.querySelector('.close').onclick=()=>{if(d!==editor||(!processing&&(!changed||confirm('放弃尚未保存的修改？'))))d.close()}
 d.oncancel=e=>{if(d===editor){e.preventDefault();d.querySelector('.close').click()}}
}
async function addPictures(files){
 if(processing)return
 if(!editor.open)openEditor()
 fail('');processing=true
 try{
 for(const f of files){
 if(pics.length>=6)throw Error('每个案例最多添加 6 张截图。')
 if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>24*1024*1024)throw Error('请使用小于 24 MB 的 PNG、JPG 或 WebP 图片。')
 $('#shot-tip').textContent='正在处理截图…'
 const bitmap=await createImageBitmap(f)
 const ratio=Math.min(1,3200/Math.max(bitmap.width,bitmap.height),Math.sqrt(5200000/(bitmap.width*bitmap.height)))
 const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(bitmap.width*ratio));cv.height=Math.max(1,Math.round(bitmap.height*ratio))
 const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(bitmap,0,0,cv.width,cv.height);bitmap.close()
 const uri=cv.toDataURL('image/jpeg',.91)
 if(uri.length+pics.reduce((n,s)=>n+s.length,0)>12000000)throw Error('截图合计过大，请分成两条案例。')
 pics.push(uri);changed=true
 }
 }catch(e){fail(e.name==='Error'?e.message:'无法读取图片，请换一张 PNG 或 JPG 截图。')}finally{processing=false;previews();$('#shot').value=''}
}
$('#shot').onchange=e=>addPictures([...e.target.files])
$('#drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#shot').click()}}
document.addEventListener('paste',e=>{if(release.open||viewer.open||dlg.open)return;const f=[...e.clipboardData.files];if(f.length){e.preventDefault();addPictures(f)}})
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#drop').classList.add('over')}})
document.addEventListener('dragleave',()=>$('#drop').classList.remove('over'))
document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();$('#drop').classList.remove('over');if(!release.open&&!viewer.open&&!dlg.open)addPictures([...e.dataTransfer.files])}})
form.onsubmit=async e=>{
 e.preventDefault()
 if(processing)return fail('请等图片处理完成。')
 if(!pics.length)return fail('请先添加一张案例截图。')
 const prev=temp.find(x=>x.id===editID)
 const c={id:editID||'case-'+crypto.randomUUID().replaceAll('-',''),created:prev?.created||Date.now(),images:[...pics],group:Number($('#cgroup').value),goals:all('#targets input:checked').map(box=>Number(box.value))}
 for(const k of ['title','url','author','text','use','record'])c[k]=$('#c'+k).value.trim()
 if(c.url&&!extract(c.url))return fail('请填写有效网址，或者留空自动生成搜索链接。')
 c.url=extract(c.url);c.title=c.title||c.text.split('\n')[0].slice(0,35)||groups[c.group].querySelector('h2').textContent+' · '+new Date().toLocaleDateString('zh-CN')
 if(!valid(c))return fail('请检查标题、图片和链接格式。')
 try{await db('put',c)}catch{return fail('浏览器没有足够的存储空间或禁止保存。请启用网站存储后再试。')}
 temp=temp.filter(x=>x.id!==c.id);temp.push(c);render();editor.close();jump(c.id)
 if(e.submitter?.value==='release')publish(c);else notify('已保存到本机。点击“发布给所有人”即可共享。')
}
function publish(c){
 publishing=c;$('#pub-name').textContent=c.title;$('#fname').textContent=c.id+'.json';$('#pub-msg').textContent=''
 $('#web-publish').hidden=manager;$('#local-publish').hidden=!manager;$('#send-case').disabled=false;release.showModal()
}
$('#export-case').onclick=()=>{
 const href=URL.createObjectURL(new Blob([JSON.stringify(publishing)],{type:'application/json'}))
 const a=link('',href);a.download=publishing.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),30000)
}
$('#send-case').onclick=async()=>{
 const c=publishing;$('#send-case').disabled=true;$('#pub-msg').textContent='正在提交到 GitHub…'
 try{const res=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json','X-Guide-Key':$('meta[name="local-key"]').content},body:JSON.stringify(c)})
 const r=await res.json();if(!res.ok)throw Error(r.message||'未发布成功，案例已保留在本机。')
 shared.push(c);render();release.close();jump(c.id);notify('已提交到 GitHub。公开页面会在部署完成后更新。')
 }catch(e){$('#pub-msg').textContent=e.message;$('#send-case').disabled=false}
}
async function loadShared(){
 if(location.protocol==='file:')return
 const response=await fetch('gallery.json',{cache:'no-cache'})
 if(!response.ok)throw Error('目录读取失败')
 const list=await response.json()
 const names=list.filter(n=>/^case-[a-f0-9]{32}\.json$/.test(n))
 const out=await Promise.allSettled(names.map(async n=>{
 const r=await fetch('cases/'+n);if(!r.ok)throw Error('读取失败')
 const c=await r.json();if(!valid(c)||n!==c.id+'.json')throw Error('案例格式不正确')
 return c
 }))
 shared=out.filter(x=>x.status==='fulfilled').map(x=>x.value)
 if(shared.length!==names.length)notify('部分新增案例未能加载，请刷新重试。')
}
Promise.all([db('getAll').then(rows=>{temp=rows.filter(valid)}).catch(()=>notify('当前浏览器未开启本机存储。')),loadShared().catch(()=>notify('新增案例暂时无法读取，请刷新重试。'))]).then(()=>{
 render()
 if(/^#case-[a-f0-9]{32}$/.test(location.hash))jump(location.hash.slice(1))
})
// Public discovery uses predefined search terms only. No form content or local photos are sent.
const library=[[0,"香港中文大学（深圳）人工智能学院开放日","把 AI 体验搬到教学楼架空层，用艺术主题串联全天的互动项目。","港中大（深圳）人工智能学院","https://sai.cuhk.edu.cn/article/261"],[1,"银杏节 IP 形象征集暨 AIGC 文创大赛","围绕学校银杏节设计形象，让师生和校友围绕同一个校园符号创作。","河北经贸大学","https://www.hueb.edu.cn/info/1067/36622.htm"],[2,"AI 切磋大会「万物皆可交互」","从互动故事到可操作影像，让观众通过探索改变作品的呈现方式。","碳基社区","https://www.carbounity.com/activities/52"],[3,"Hi Youth 黑客松里的 19 份作品","从组队选题到游园会演示，参与者把生活里的小问题做成可试用的产品。","OpenBMB","https://openbmb.cn/newsroom/hi-youth-hackathon-modelbest-pilotdeck-recap"],[0,"中关村创业大街的 AI 创造者嘉年华","用整条街的展区连接创作者和公众，让路人沿途体验多种 AI 产品。","北京市科委、中关村管委会","https://www.ncsti.gov.cn/kjdt/scyq/zgckxc/zgcdt/202509/t20250919_219630.html"],[1,"屈臣氏集团 185 周年高校 AIGC 创意大赛","以品牌周年为题，向高校学生征集 AI 创意作品。","未来设计师大赛","https://ncda.org.cn/dsjs/dsnr/mtsd/9B6/"],[2,"人工智能学院破冰活动中的兴趣聚类","先用兴趣找到新伙伴，再用加字讲故事的方式让小组成员接力创作。","中国科学院大学人工智能学院","https://ai.ucas.edu.cn/index.php/zh-cn/dthd/sshd/7543-20251602"],[3,"清华 Outlier 黑客松的校园互动作品","团队把 AI 分身和校园 NFC 贴纸结合，学生用手机轻触就能体验。","中国教育和科研计算机网","https://cernet.edu.cn/xxh/xy/xytp/202603/t20260323_2723858.shtml"],[0,"校园生涯体验嘉年华与就业创业服务开放日","把 AI 体验和职业规划活动放在同一场开放日，围绕真实就业场景设计互动。","广东工业大学","https://xsc.gdut.edu.cn/info/1033/6451.htm"],[1,"夏日清凉实验室 AI 脑洞大赛","以夏天降温为主题，参赛者提交想象中的产品图，并说明用到的提示词和工具。","易企秀","https://help.eqxiu.com/doc/3758/"],[2,"AgentLand Festival 游戏创作交流","通过系列工作坊交流 AI 游戏开发经验，认识潜在队友，再把作品带到年终活动。","AgentLand","https://itch.io/jam/agentland-festival-2025"],[3,"百所高校顺德行暨创青春 AI 黑客松","用企业实际问题出题，团队现场展示方案，邀请企业代表判断试用价值。","中国教育电视台","https://www.centv.cn/yaowen114/p/600553.html"]].map(([group,title,summary,source,url])=>({group,title,summary,source,url,date:'',live:false}))
const topicNames=['展览互动','品牌征集','社群共创','作品展示']
const queries=['AI 互动体验 嘉年华','AIGC 创意大赛 作品征集','AI 共创工作坊 交流会','AI 黑客松 Demo 市集']
const panel=$('#posts'),list=$('#post-list'),info=$('#post-info'),cacheKey='ai-discovery-v1'
let topic=-1,pg=0,matches=[],scanning=false,providers=0,timeLabel='',hadDraft=false
const feedSize=6
function cleanPost(str,n){
 const txt=String(str||'').slice(0,1500).replace(/<[^>]*>/g,' ').replace(/&#(x[\da-f]+|\d+);/gi,(m,k)=>{let code=k[0]==='x'?parseInt(k.slice(1),16):Number(k);return code>0&&code<1114112?String.fromCodePoint(code):''}).replace(/&(?:amp|quot|hellip|nbsp|lt|gt|apos);/g,k=>({'&amp;':'&','&quot;':'"','&hellip;':'…','&nbsp;':' ','&lt;':'<','&gt;':'>','&apos;':"'"})[k]).replace(/https?:\/\/\S+|!\[[^\]]*\]\([^)]*\)|[#*_\x60]/g,' ').replace(/\s+/g,' ').trim()
 return txt.length>n?txt.slice(0,n-1).trim()+'…':txt
}
function siteOK(p){
 try{const u=new URL(p.url);return u.protocol==='https:'&&!u.username&&!u.password&&['www.qbitai.com','www.aihub.cn','github.com'].includes(u.hostname)&&Number.isInteger(p.group)&&p.group>=0&&p.group<=3&&typeof p.title==='string'&&p.title.length>3&&p.title.length<=80&&typeof p.summary==='string'&&typeof p.source==='string'&&typeof p.date==='string'}catch{return false}
}
function isEvent(title,g){
 if(!title||/版本|网红公关|股价|投融资|电话|代孕|捐卵|代考|代写|代理加盟|加微信|招聘|修复|周报|日报|bug|roadmap|task|待办|补齐|勘误|工单|站点|页面改版|报名提醒|官网改版|反思 \+|Consulting|R\d{2}|项目规划|总结报告生成|冲冠计划|試點|搭建網站|生成与|团队管理|请问|工程化|Refactor|回饋|汇报材料|如何安装|網站|开发计划|反爬|修正|开源协作|安装|流程改善|学习笔记|[0-9]{8}/i.test(title))return false
 return [/嘉年华|开放日|体验展|艺术展|互动体验|创意市集|体验区|游园|AI市集|AI 市集|互动展|博览会|展览|创客节|体验日/,/创作大赛|海报大赛|创意赛|设计大赛|创意大赛|长片大赛|短片大赛|征稿|作品征集|创作者大赛|创作者计划|影像大赛|创作赛|创意征集|创作挑战/,/工作坊|分享会|交流会|共创营|线下沙龙|共创会|工作营|训练营|创作营|黑客聚会|分享會|交流會|共創營|线下聚会|体验营|研习营|创意工坊|音乐工坊|交流沙龙/,/黑客松|黑客马拉松|创客大赛|作品展|路演日|Demo Day|应用挑战赛|产品路演|开发大赛|项目路演|开发者大赛/i][g].test(title)
}
function postData(group,title,summary,source,url,date){
 const t=cleanPost(title,80)
 if(!isEvent(t,group))return null
 let note=cleanPost(summary,49)
 if(/(assigned teamwork|for agent to|refs? \d+|https?:|github actions|仿冒|##|\.md\b|pull request|todo|acceptance criteria)/i.test(note))return null
 if(note.length<7||note===t||/^(\[|[、，。]|点击链接|暂无)/.test(note))note=''
 const item={group,title:t,summary:note,source,url,date:String(date||'').slice(0,10),live:true}
 return siteOK(item)?item:null
}
async function publicJSON(url){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),11000)
 try{const r=await fetch(url,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
 if(!r.ok)throw Error('搜索源暂不可用')
 return await r.json()}finally{clearTimeout(timer)}
}
async function news(domain,q,i){
 const url=new URL('https://'+domain+'/wp-json/wp/v2/posts')
 url.search=new URLSearchParams({search:q,per_page:'24',_fields:'title,link,date,excerpt'})
 const items=await publicJSON(url)
 return items.map(p=>postData(i,p.title?.rendered,p.excerpt?.rendered,domain==='www.qbitai.com'?'量子位':'AIHub',p.link,p.date)).filter(Boolean)
}
async function discussions(term,i){
 const url=new URL('https://api.github.com/search/issues')
 url.search=new URLSearchParams({q:'"'+term+'" AI in:title is:issue',per_page:'25'})
 const data=await publicJSON(url)
 return data.items.filter(x=>/[\u3400-\u9fff]/.test(x.title)&&!x.pull_request&&/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/\d+$/.test(x.html_url)).map(x=>postData(i,x.title,x.body,'GitHub 社区',x.html_url,x.created_at)).filter(Boolean)
}
function uniquePosts(items){
 const seen=new Set(),out=[]
 for(const p of items){const key=p.title.replace(/[\s\p{P}\p{S}]/gu,'').toLowerCase()
 if(!key||seen.has(p.url)||seen.has(key))continue
 seen.add(p.url);seen.add(key);out.push(p)}
 return out
}
function collect(){
 const baskets=topicNames.map((_,i)=>uniquePosts([...matches.filter(x=>x.group===i).sort((a,b)=>Number(a.source==='GitHub 社区')-Number(b.source==='GitHub 社区')||b.date.localeCompare(a.date)),...library.filter(x=>x.group===i)]))
 if(topic!==-1)return baskets[topic]
 const out=[]
 for(let i=0;i<Math.max(...baskets.map(b=>b.length));i++)for(const b of baskets)if(b[i])out.push(b[i])
 return uniquePosts(out)
}
function renderPosts(){
 const results=collect(),count=results.length,liveCount=results.filter(p=>p.live).length
 pg=Math.min(pg,Math.max(0,Math.ceil(count/feedSize)-1))
 const first=pg*feedSize,shown=results.slice(first,first+feedSize)
 info.textContent=(scanning?'正在联网搜索，先展示可用内容。':providers?'搜索于 '+timeLabel+'。':'网络来源暂不可用，显示已整理的参考帖。')+' 联网 '+liveCount+' 条，精选 '+(count-liveCount)+' 条。'
 $('#post-xhs').href='https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent(queries[topic]||'校园 AI 活动 创意玩法')+'&type=51'
 all('#post-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===topic+1)))
 $('#post-more').hidden=count<=feedSize;$('#post-more').textContent=first+feedSize>=count?'回到首批':'再看一批'
 $('#post-reload').disabled=scanning;$('#post-reload').textContent=scanning?'搜索中…':'重新搜索'
 list.replaceChildren()
 for(const p of shown){
 const row=el('div','post-row'),by=el('div','post-by'),title=link(p.title,p.url)
 title.target='_blank';title.rel='noopener noreferrer';by.append(el('b','',topicNames[p.group]),el('span','',p.source),el('span','',p.date||''))
 row.append(by,title)
 if(p.summary)row.append(el('p','',p.summary))
 const foot=el('div','post-by'),saved=[...shared,...temp].find(x=>x.url===p.url)
 foot.append(el('span','',p.live?'联网结果':'精选参考'),button(saved?'查看已加入案例':'＋ 加入案例',async e=>{
 const hit=[...shared,...temp].find(x=>x.url===p.url)
 if(hit){jump(hit.id);return}
 const btn=e.currentTarget;btn.disabled=true
 try{await saveFound(p);renderPosts()}catch{btn.disabled=false;notify('未能保存，请检查浏览器本机存储空间。')}
 },''))
 row.append(foot);list.append(row)
 }
}
function resultCover(p){
 const canvas=document.createElement('canvas');canvas.width=540;canvas.height=720
 const ctx=canvas.getContext('2d')
 ctx.fillStyle=['#114f56','#8e4432','#405f44','#264b70'][p.group];ctx.fillRect(0,0,540,720)
 ctx.fillStyle='#e5f8ec';ctx.font='26px "Microsoft YaHei",sans-serif';ctx.fillText(topicNames[p.group],42,72)
 ctx.fillStyle='white';ctx.font='bold 42px "Microsoft YaHei",sans-serif'
 let line='',lines=[]
 for(const ch of p.title){if(ctx.measureText(line+ch).width>449){lines.push(line);line=''}line+=ch}
 if(line)lines.push(line)
 const start=356-(lines.length-1)*31
 lines.forEach((ln,i)=>ctx.fillText(ln,42,start+i*62))
 ctx.font='25px "Microsoft YaHei",sans-serif';ctx.fillStyle='#e5f8ec';ctx.fillText(p.source,42,663,450)
 return canvas.toDataURL('image/jpeg',.86)
}
async function saveFound(p){
 const c={id:'case-'+crypto.randomUUID().replaceAll('-',''),created:Date.now(),images:[resultCover(p)],group:p.group,goals:[[0],[0,4],[1,2],[3]][p.group],title:p.title,author:p.source,url:p.url,text:p.summary,record:'',use:''}
 if(!valid(c))throw Error('Invalid case')
 await db('put',c);temp.push(c);render();jump(c.id);notify('已加入本机案例，标题、来源和原文链接已填好。')
}
function showPosts(scroll=true){
 panel.hidden=false;$('#post-body').hidden=false;$('#post-hide').textContent='收起';$('#post-hide').setAttribute('aria-expanded','true')
 renderPosts()
 if(scroll)panel.scrollIntoView({block:'start',behavior:'instant'})
}
async function discover(filter=-1,scroll=true){
 topic=filter;pg=0
 if(scanning){showPosts(scroll);return}
 scanning=true;showPosts(scroll)
 const jobs=[news('www.qbitai.com','嘉年华',0),news('www.qbitai.com','创作大赛',1),news('www.qbitai.com','黑客松',3),discussions('工作坊',2),discussions('黑客松',3),news('www.aihub.cn','创意大赛',1)]
 let found=[],good=0
 await Promise.allSettled(jobs.map(async job=>{
 const rows=await job
 good++
 if(!rows.length)return
 found=uniquePosts([...found,...rows])
 if(found.length===rows.length){matches=found;renderPosts()}
 }))
 providers=good
 matches=found
 timeLabel=new Date().toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
 scanning=false;renderPosts()
 try{localStorage.setItem(cacheKey,JSON.stringify({matches,timeLabel,providers,topic,folded:$('#post-body').hidden}))}catch{}
}
;['全部',...topicNames].forEach((title,i)=>$('#post-tabs').append(button(title,()=>{topic=i-1;pg=0;renderPosts()},'')))
$('#post-hide').onclick=()=>{
 const folded=$('#post-body').hidden=!$('#post-body').hidden
 $('#post-hide').textContent=folded?'展开':'收起';$('#post-hide').setAttribute('aria-expanded',String(!folded))
 try{let o=JSON.parse(localStorage.getItem(cacheKey));if(o){o.folded=folded;localStorage.setItem(cacheKey,JSON.stringify(o))}}catch{}
}
$('#post-reload').onclick=()=>discover(topic)
$('#post-more').onclick=()=>{pg=(pg+1)%Math.ceil(collect().length/feedSize);showPosts()}
$('#post-share').onclick=async()=>{
 const href=base+'?posts='+(topic+1)+'#posts'
 try{await navigator.clipboard.writeText(href);notify('搜索页链接已复制。打开后会按同一分类重新搜索。')}catch{prompt('复制搜索页链接',href)}
}
$('#post-search').onclick=()=>{
 if(processing)return fail('请等待图片处理完成。')
 hadDraft=changed||!!editID;editor.close();discover()
}
const oldAdd=$('#add-case').onclick
$('#add-case').onclick=()=>{if(hadDraft){hadDraft=false;editor.showModal()}else oldAdd()}
const wanted=new URLSearchParams(location.search).get('posts')
if(/^[0-4]$/.test(wanted||'')){discover(Number(wanted)-1,true)}
else try{
 const state=JSON.parse(localStorage.getItem(cacheKey))
 if(state&&Array.isArray(state.matches)){matches=state.matches.filter(siteOK);providers=state.providers;timeLabel=state.timeLabel;topic=Number.isInteger(state.topic)&&state.topic>=-1&&state.topic<4?state.topic:-1;showPosts(false);if(state.folded)$('#post-hide').click()}
}catch{}
})()
