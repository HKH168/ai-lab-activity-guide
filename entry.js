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
 fig.append(z,el('figcaption','',c.images.length+' 张截图，点击放大'))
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
 ctl.append(button('查看截图',()=>view(c)))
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
 if(items.length)$('header + .strip + small').textContent='点击封面查看案例。标有“仅本机”的内容不会随网址分享。'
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
})()
