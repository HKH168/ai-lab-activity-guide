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

const mail=$('#qq-mail'),nick=$('#nickname'),pass=$('#pass'),gate=$('#gate'),personal=$('#personal'),msg=$('#login-note')
let user=null,creating=false,restoreData=null
const enc=new TextEncoder(),dec=new TextDecoder()
const safeName=v=>typeof v==='string'&&v.trim().length<=24&&!/[@＠\r\n]/.test(v)?v.trim():''
const contributor=c=>safeName(c?.addedBy)||user?.name||''
function normalize(v){
 const s=String(v||'').trim().toLowerCase()
 return /^\d{5,12}$/.test(s)?s+'@qq.com':s
}
for(const k of [2,4,7,5]){
 const art=$('.strip a[href="#p'+k+'"]'),tile=el('div',art.className)
 tile.style.cssText=art.style.cssText;$('#covers').append(tile)
}
function openStore(name,table){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open(name,1)
  r.onupgradeneeded=()=>r.result.createObjectStore(table,{keyPath:'id'})
  r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
 })
}
const vault=openStore('guide-private-v1','records')
function batch(store,table,run,mode='readonly'){
 return new Promise((resolve,reject)=>{
  const tx=store.transaction(table,mode),r=run(tx.objectStore(table))
  tx.oncomplete=()=>resolve(r?.result)
  tx.onabort=()=>reject(tx.error)
 })
}
async function records(action,mode){return batch(await vault,'records',action,mode)}
const range=id=>IDBKeyRange.bound(id+':',id+':\uffff')
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
function encode(b){
 let out=''
 const a=new Uint8Array(b)
 for(let i=0;i<a.length;i+=32768)out+=String.fromCharCode(...a.subarray(i,i+32768))
 return btoa(out)
}
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
async function keyFor(password,salt){
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:decode(salt),iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(key,id,object){
 const iv=bytes(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},key,enc.encode(JSON.stringify(object)))
 return {id,iv:encode(iv),data:encode(cipher)}
}
async function unlock(key,r){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(r.iv),additionalData:enc.encode(r.id)},key,decode(r.data))
 return JSON.parse(dec.decode(plain))
}
async function db(op,value){
 if(!user)throw Error('请先登录')
 const id=user.id+':'+(op==='delete'?value:value.id)
 if(op==='delete')return records(o=>o.delete(id),'readwrite')
 const saved=await seal(user.key,id,value)
 return records(o=>o.put(saved),'readwrite')
}
function mode(create=false,backup=null){
 creating=create;restoreData=backup;pass.value='';msg.textContent=''
 nick.required=create;nick.value=''
 nick.placeholder=create?'用于案例封面下方的署名':'输入注册时的用户名，留空沿用原名'
 $('#sign-title').textContent=backup?'恢复账号备份':create?'创建本机账号':'登录手册'
 $('#switch-mode').textContent=create||backup?'已有账号，去登录':'创建本机账号'
 $('#enter').textContent=backup?'恢复并登录':create?'创建并进入手册':'登录'
 pass.autocomplete=create?'new-password':'current-password'
 pass.placeholder=create?'至少 8 位，请勿使用 QQ 密码':'请输入手册密码'
}
function oldProfile(){try{return JSON.parse(localStorage.getItem('ai-guide-profile-v1'))||{}}catch{return {}}}
$('#switch-mode').onclick=()=>mode(!creating&&!restoreData)
$('#restore').onclick=()=>$('#backup-file').click()
$('#backup-file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{
  const data=JSON.parse(await f.text())
  if(data.format!=='guide-private-v1'||!Array.isArray(data.rows)||!data.profile?.salt)throw Error()
  mode(false,data);mail.focus()
  msg.textContent='请输入备份对应的 QQ 邮箱和原手册密码。'
 }catch{mode();msg.textContent='文件无法识别，请选择从「我的」导出的账号备份。'}
}
async function readCases(key,id,rows){
 const cases=[]
 for(const r of rows){
  const c=await unlock(key,r)
  if(!valid(c)||r.id!==id+':'+c.id)throw Error('案例数据不完整')
  cases.push(c)
 }
 return cases
}
// The old guide had one unscoped store. Move only confirmed records after a durable copy.
async function migrate(){
 const old=oldProfile(),prior=normalize(old.email)
 if(prior&&prior!==user.email)return
 const store=await openStore('ai-guide-entries-v1','items')
 try{
  const rows=await batch(store,'items',o=>o.getAll())
  const matches=rows.filter(c=>valid(c)&&(!safeName(c.addedBy)||c.addedBy===user.name||(prior&&c.addedBy===old.name)))
  if(!matches.length||!confirm('检测到旧版本保存在本机的 '+matches.length+' 条案例。确认是你的案例，并转入「'+user.name+'」的账号吗？'))return
  for(const c of matches){
   if(!temp.some(x=>x.id===c.id)){
    c.addedBy=contributor(c);await db('put',c);temp.push(c)
   }
   await batch(store,'items',o=>o.delete(c.id),'readwrite')
  }
 }finally{store.close()}
}
async function login(e){
 e.preventDefault()
 const email=normalize(mail.value),name=safeName(nick.value),password=pass.value
 if(!/^[a-z0-9][a-z0-9._-]*@qq\.com$/.test(email)){msg.textContent='请填写有效的 QQ 邮箱。';return}
 if(creating&&(!name||password.length<8)){msg.textContent='请填写用户名和至少 8 位的手册密码。';return}
 const controls=all('#gate input,#gate button')
 controls.forEach(n=>n.disabled=true);msg.textContent=''
 try{
  const id=encode(await crypto.subtle.digest('SHA-256',enc.encode(email)))
  const existing=await records(o=>o.get(id)),backup=restoreData
  if(creating&&existing){msg.textContent='此邮箱已有本机账号，请切换到登录。';return}
  if(!creating&&!existing&&!backup){msg.textContent='此浏览器没有该账号，请创建本机账号或从备份恢复。';return}
  if(backup&&backup.profile.id!==id){msg.textContent='邮箱与备份不一致。';return}
  if(existing&&backup&&backup.profile.salt!==existing.salt){msg.textContent='已有同邮箱的另一账号。请用其他浏览器恢复，以免覆盖数据。';return}
  let profile=existing||backup?.profile
  const salt=profile?.salt||encode(bytes(16)),key=await keyFor(password,salt)
  let identity
  if(creating){
   identity={email,name};profile={...await seal(key,id,identity),salt}
  }else{
   try{identity=await unlock(key,profile)}catch{msg.textContent='手册密码错误，或备份已损坏。';return}
   if(identity.email!==email||!safeName(identity.name))throw Error()
   if(nick.value.trim()&&name!==identity.name){msg.textContent='用户名不匹配，请填写注册时的用户名，或留空沿用原名。';return}
  }
  const rows=existing?await records(o=>o.getAll(range(id))):[]
  const cases=await readCases(key,id,rows)
  if(backup||creating){
   const extra=backup?backup.rows.filter(r=>!rows.some(s=>s.id===r.id)):[]
   cases.push(...await readCases(key,id,extra))
   const newWords=[]
   if(backup?.drafts){
    if(!Array.isArray(backup.drafts))throw Error('备份格式不正确')
    const seen=new Set((await getDrafts(id)).map(r=>r.id))
    for(const r of backup.drafts){
     if(seen.has(r.id))continue
     await readDraft(r,id,key)
     seen.add(r.id);newWords.push(r)
    }
   }
   await records(o=>{if(!existing)o.add(profile);for(const r of [...extra,...newWords])o.add(r)},'readwrite')
  }
  let remembered=false
  if($('#remember').checked){
   try{
    await records(o=>o.put({id:sessionId,account:id,key}),'readwrite')
    remembered=true
   }catch{notify('此浏览器未能保持登录，下次打开时请再登录一次。')}
  }else await clearSession()
  sessionChannel?.postMessage('changed')
  await enterGuide({id,key,email,identity,cases},false,remembered)
 }catch(err){msg.textContent='无法读取或保存账号，请检查浏览器存储权限、可用空间或备份文件。'}
 finally{controls.forEach(n=>n.disabled=false)}
}
// The non-exportable key is stored outside all profile and backup ranges.
const sessionId='@guide-session-v1'
const sessionChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('activity-guide-session-v1'):null
let persistent=false
function clearSession(){return records(o=>o.delete(sessionId),'readwrite')}
async function enterGuide({id,key,email,identity,cases},resuming,remembered){
  persistent=remembered
  user={id,key,email,name:identity.name};temp=cases;restoreData=null
  pass.value='';mail.value='';nick.value=''
  await loadRemoved()
  if(!resuming)try{await migrate()}catch{notify('旧版案例转入未完成，重新登录可重试。')}
  $('#starting').hidden=true;gate.hidden=true;$('#top').hidden=false
  render();restoreSearch()
  const anchor=location.hash.slice(1)
  if(anchor)jump(anchor)
  else window.scrollTo({top:0,behavior:'instant'})
  refreshCloud()
  loadShared().then(()=>{render();if(personal.open)fillMyCases();if(anchor.startsWith('case-')&&location.hash==='#'+anchor)jump(anchor)}).catch(()=>notify('公开案例暂时未加载，个人案例已保留。'))
  if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{})
}
async function resume(saved){
 const {account:id,key}=saved
 if(!id||key?.extractable!==false)throw Error('Session unavailable')
 const profile=await records(o=>o.get(id))
 const identity=await unlock(key,profile)
 if(!safeName(identity.name)||!identity.email)throw Error('Invalid profile')
 const cases=await readCases(key,id,await records(o=>o.getAll(range(id))))
 if((await records(o=>o.get(sessionId)))?.account!==id)throw Error('Account changed')
 await enterGuide({id,key,email:identity.email,identity,cases},true,true)
}
$('#login').onsubmit=login

const draftMime='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const draftPrefix=id=>'draft-'+id
const getDrafts=id=>records(o=>o.getAll(range(draftPrefix(id))))
function archiveId(id,uuid){return draftPrefix(id)+':'+uuid}
async function readDraft(row,owner,key){
 const data=await unlock(key,row)
 if(!data||!/^draft-[a-f0-9-]{36}$/.test(data.uuid)||row.id!==archiveId(owner,data.uuid)||
   !Number.isFinite(data.created)||typeof data.name!=='string'||!data.name.toLowerCase().endsWith('.docx')||
   typeof data.title!=='string'||typeof data.file!=='string'||!data.file.startsWith('UEsDB'))throw Error('无效的 Word 备份')
 return data
}
async function storeDraft(blob,name,meta){
 const account=user
 if(!account)throw Error('请先登录')
 const uuid='draft-'+crypto.randomUUID(),id=archiveId(account.id,uuid)
 const file=encode(await blob.arrayBuffer())
 if(!file.startsWith('UEsDB'))throw Error('请选择有效的 Word 文档')
 const row=await seal(account.key,id,{uuid,name,created:Date.now(),file,...meta})
 if(user!==account)throw Error('账号已切换')
 await records(o=>o.add(row),'readwrite')
}

function draftSources(){
 const choices=new Map()
 for(const {article,id} of originals)choices.set(id,{id,title:article.querySelector('h3').textContent,pic:article.querySelector('figure .pic')})
 for(const c of [...temp,...shared])choices.set(c.id,{id:c.id,title:c.title,image:c.images[0]})
 return choices
}
async function snapshotCover(src){
 if(!src)return ''
 try{
  const img=new Image()
  img.src=src;await img.decode()
  const cv=document.createElement('canvas');cv.width=171;cv.height=228
  const scale=Math.max(cv.width/img.naturalWidth,cv.height/img.naturalHeight)
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale
  cv.getContext('2d').drawImage(img,(cv.width-w)/2,0,w,h)
  return cv.toDataURL('image/jpeg',.88)
 }catch{return ''}
}
function wordReference(row,main,d,choices,account){
 const name=typeof d.source==='string'?d.source:''
 // A v17 draft has only the exact reference title. Never guess between duplicates.
 const hits=!d.caseId&&name?[...choices.values()].filter(c=>c.title===name):[]
 const item=d.caseId?choices.get(d.caseId):hits.length===1?hits[0]:null
 const title=name||item?.title||''
 const target=item&&document.getElementById(item.id)?.matches('article')?item.id:''
 const cover=el(target?'a':'div','word-cover')
 const source=el('div','word-source')
 const label=el(target?'a':'span','word-reference',title)
 if(target){
  for(const a of [cover,label]){
   a.href='#'+target
   a.onclick=e=>{e.preventDefault();personal.close();jump(target)}
  }
  cover.setAttribute('aria-label','查看参考案例「'+title+'」')
 }
 const img=typeof d.thumb==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d.thumb)?d.thumb:item?.image
 if(img)cover.append(photo(img,''))
 else if(item?.pic){
  const tile=el('span',item.pic.className.replace('zoom','').trim())
  tile.style.cssText=item.pic.style.cssText
  tile.setAttribute('aria-hidden','true')
  cover.append(tile)
 }else{
  cover.classList.add('word-file-icon')
  cover.textContent='DOCX'
 }
 if(title)source.append(el('span','word-prefix','参考案例：'),label)
 if(!item&&!img){
  const pick=el('select','word-picker')
  pick.setAttribute('aria-label','为「'+d.title+'」关联参考案例')
  pick.add(new Option('关联参考案例…',''))
  for(const c of choices.values()){
   if(document.getElementById(c.id)?.matches('article'))pick.add(new Option(c.title,c.id))
  }
  pick.onchange=async()=>{
   const selected=choices.get(pick.value)
   if(!selected||account!==user)return
   pick.disabled=true
   try{
    const id=archiveId(account.id,d.uuid)
    const row=await seal(account.key,id,{...d,source:selected.title,caseId:selected.id,thumb:await snapshotCover(selected.image)})
    if(account!==user)return
    await records(o=>o.put(row),'readwrite');await loadWords()
    $('#word-status').textContent='已关联「'+selected.title+'」。'
   }catch{pick.disabled=false;$('#word-status').textContent='关联未保存，请稍后重试。'}
  }
  source.append(pick)
 }
 row.append(cover)
 main.append(source)
}

window.saveActivityWord=async(blob,name,p)=>{
 await storeDraft(blob,name,{title:p.title,level:p.level,source:p.source,caseId:p.caseId,thumb:await snapshotCover(p.cover),n:p.n,total:p.total,budget:p.budget})
 if(personal.open)await loadWords()
}
function saveWordFile(d){
 const linkURL=URL.createObjectURL(new Blob([decode(d.file)],{type:draftMime}))
 const a=link('',linkURL)
 a.download=d.name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(linkURL),60000)
}

// Read the saved document locally. Never insert Word markup, links or external images into the page.
const wordView=$('#preview-word'),paper=$('#preview-paper')
let zipReady,viewVersion=0,viewUrls=[]
function getZipReader(){
 if(window.JSZip)return Promise.resolve(window.JSZip)
 if(!zipReady)zipReady=new Promise((resolve,reject)=>{
  const script=el('script')
  script.src='jszip.min.js'
  script.onload=()=>window.JSZip?resolve(window.JSZip):reject()
  script.onerror=()=>reject()
  document.head.append(script)
 }).catch(()=>{zipReady=null;throw Error('预览组件加载失败，请检查网络后重试。')})
 return zipReady
}
function clearPaper(){
 viewVersion++
 paper.replaceChildren()
 paper.scrollTop=0
 viewUrls.forEach(url=>URL.revokeObjectURL(url))
 viewUrls=[]
}
wordView.onclose=()=>{
 clearPaper()
 for(const key of ['title','date','count'])$('#preview-'+key).textContent=''
 for(const key of ['prev','next','download'])$('#preview-'+key).onclick=null
}
$('#preview-close').onclick=()=>wordView.close()
async function showProposal(docs,i){
 const d=docs[i]
 if(!d)return
 clearPaper()
 const version=viewVersion,prev=$('#preview-prev'),next=$('#preview-next')
 $('#preview-title').textContent=d.title
 $('#preview-date').textContent=new Date(d.created).toLocaleString('zh-CN')+(d.sharedWord?' · '+d.addedBy+' 共享':d.imported?' 导入':' 生成')
 $('#preview-count').textContent=`${i+1} / ${docs.length}`
 prev.disabled=i===0
 next.disabled=i===docs.length-1
 prev.onclick=()=>showProposal(docs,i-1)
 next.onclick=()=>showProposal(docs,i+1)
 $('#preview-download').onclick=()=>saveWordFile(d)
 paper.textContent='正在打开草案…'
 if(!wordView.open)wordView.showModal()
 try{
  const reader=await getZipReader()
  if(version!==viewVersion)return
  const zip=await reader.loadAsync(decode(d.file))
  if(version!==viewVersion)return
  const content=await renderProposal(zip,version)
  if(version===viewVersion)paper.replaceChildren(content)
 }catch(err){
  if(version===viewVersion)paper.textContent=err?.message?.startsWith('预览组件')?err.message:'这份文件暂时无法预览，请下载 Word 查看。'
 }
}
async function renderProposal(zip,version){
 const attr=(node,key='val')=>node&&Array.from(node.attributes).find(a=>a.localName===key)?.value
 const child=(node,key)=>node&&Array.from(node.children).find(c=>c.localName===key)
 const first=(node,key)=>node.getElementsByTagNameNS('*',key)[0]
 // Bound inflated bytes even if an imported file reports an incorrect size.
 function readPart(file,limit){
  return new Promise((resolve,reject)=>{
   if(!file||file._data.uncompressedSize>limit)return reject(Error())
   const stream=file.internalStream('uint8array'),chunks=[]
   let total=0
   stream.on('data',bytes=>{
    total+=bytes.length
    if(total>limit||version!==viewVersion){stream.pause();reject(Error());return}
    chunks.push(bytes)
   }).on('error',reject).on('end',()=>resolve(new Blob(chunks))).resume()
  })
 }
 async function xml(path){
  const file=zip.file(path)
  const text=await (await readPart(file,8*1024*1024)).text()
  if(version!==viewVersion||/<!DOCTYPE/i.test(text))throw Error()
  const doc=new DOMParser().parseFromString(text,'application/xml')
  if(first(doc,'parsererror'))throw Error()
  return doc
 }
 const doc=await xml('word/document.xml'),body=first(doc,'body')
 if(!body)throw Error()
 const fragment=document.createDocumentFragment(),pictures=[]
 let count=0
 function draw(parent,node,depth=0){
  if(depth>60||++count>60000)throw Error()
  const type=node.localName
  let out=parent
  switch(type){
   case 'p':{
    const style=attr(child(child(node,'pPr'),'pStyle'))||''
    out=el('div','pv-line'+(/^title$/i.test(style)?' pv-title':/^(heading|标题)/i.test(style)?' pv-heading':''))
    break
   }
   case 'r':{
    const bold=child(child(node,'rPr'),'b')
    if(bold&&!['0','false','off'].includes(attr(bold)))out=el('strong')
    break
   }
   case 'tbl':{
    const wrap=el('div','pv-table')
    parent.append(wrap)
    parent=wrap
    out=el('table')
    break
   }
   case 'tr':out=el('tr');break
   case 'tc':
    out=el('td')
    out.colSpan=Math.min(32,Number(attr(child(child(node,'tcPr'),'gridSpan')))||1)
    break
   case 't':parent.append(node.textContent);return
   case 'tab':parent.append('\t');return
   case 'br':case 'cr':parent.append(el('br'));return
   case 'drawing':case 'pict':{
    const id=attr(first(node,'blip'),'embed')||attr(first(node,'imagedata'),'id')
    const holder=el('span','','［图片］')
    parent.append(holder)
    if(id)pictures.push({id,holder})
    return
   }
   case 'body':case 'hyperlink':case 'sdt':case 'sdtContent':case 'ins':case 'smartTag':
   case 'customXml':case 'moveTo':case 'AlternateContent':case 'Choice':break
   default:return
  }
  if(out!==parent)parent.append(out)
  for(const c of node.children)draw(out,c,depth+1)
 }
 draw(fragment,body)
 if(!fragment.textContent.trim())throw Error()
 if(pictures.length){
  const rels=await xml('word/_rels/document.xml.rels').catch(()=>null)
  const paths=new Map()
  if(rels)for(const r of rels.documentElement.children){
   const path=attr(r,'Target')||''
   if(attr(r,'TargetMode')!=='External'&&/^media\/[^/\\]+\.(png|jpe?g|gif|webp)$/i.test(path))paths.set(attr(r,'Id'),'word/'+path)
  }
  let remaining=16*1024*1024
  const loaded=new Map()
  for(const {id,holder} of pictures.slice(0,60)){
   if(version!==viewVersion)throw Error()
   const path=paths.get(id)
   if(!path)continue
   if(!loaded.has(path)){
    const file=zip.file(path)
    if(!file||file._data.uncompressedSize>remaining)continue
    const bytes=await readPart(file,remaining).catch(()=>null)
    if(!bytes||version!==viewVersion)continue
    remaining-=bytes.size
    const mime='image/'+path.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')
    const url=URL.createObjectURL(new Blob([bytes],{type:mime}))
    loaded.set(path,url)
    viewUrls.push(url)
   }
   const img=el('img')
   img.alt='草案插图'
   img.src=loaded.get(path)
   holder.replaceWith(img)
  }
 }
 return fragment
}

let listVersion=0
async function loadWords(){
 const version=++listVersion,account=user,box=$('#word-list'),note=$('#word-count')
 box.replaceChildren();note.textContent='正在读取草案…'
 try{
  const rows=await getDrafts(account.id)
  const found=await Promise.allSettled(rows.map(r=>readDraft(r,account.id,account.key)))
  if(user!==account||version!==listVersion)return
  const docs=found.filter(v=>v.status==='fulfilled').map(v=>v.value).sort((a,b)=>b.created-a.created)
  note.textContent=docs.length?'共 '+docs.length+' 份，最新版本在前。':'在案例下点击「分析参考」生成 Word，草案会自动保存在这里。'
  if(docs.length!==rows.length)note.textContent+=' 部分文件暂时无法读取。'
  const choices=draftSources()
  for(const d of docs){
   const row=el('div','word-row'),main=el('div','word-title'),acts=el('div','word-acts')
   const stamp=new Date(d.created).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
   main.append(el('b','',d.title))
   wordReference(row,main,d,choices,account)
   main.append(el('small','',stamp+(d.imported?' 导入':' 生成')))
   if(!d.imported)main.append(el('small','',d.level+'　'+d.n+' 人　预计 '+d.total+' 元'+(Number.isFinite(d.budget)?'　预算上限 '+d.budget+' 元':'')))
   const dl=button('下载 Word',()=>saveWordFile(d),'outline')
   const del=button('删除',async()=>{
    if(d.shareKey){
     try{
      const list=await syncRequest()
      syncWordList(list)
      if(sharedDocs.has(d.uuid)){note.textContent='请先撤回这份 Word 的共享，再删除本机文件。';return}
     }catch{note.textContent='暂时无法核实共享状态，请联网后重试。';return}
    }
    if(!confirm('删除这份草案「'+d.title+'」？原案例和已下载的文件会保留。'))return
    try{
     await records(o=>o.delete(archiveId(account.id,d.uuid)),'readwrite')
     await loadWords()
     $('#word-status').textContent='已删除「'+d.title+'」，原案例已保留。'
    }catch{note.textContent='删除失败，请重试。'}
   },'word-delete')
   dl.setAttribute('aria-label','下载 Word '+d.title)
   del.setAttribute('aria-label','删除草案 '+d.title)
   const preview=button('预览',()=>showProposal(docs,docs.indexOf(d)),'word-preview')
   preview.setAttribute('aria-label','预览 '+d.title)
   preview.setAttribute('aria-haspopup','dialog')
   acts.append(preview,dl,wordSharing(d,account),del);row.append(main,acts);box.append(row)
  }
  updateShareButtons()
 }catch{note.textContent='未能读取草案，请重试。'}
}
$('#word-import').onclick=()=>$('#word-file').click()
$('#word-file').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value=''
 const btn=$('#word-import'),msg=$('#word-status')
 if(!files.length)return
 btn.disabled=true;let ok=0
 try{
  for(const f of files){
   if(!/\.docx$/i.test(f.name)||f.size>16*1024*1024)continue
   try{
    const bytes=await f.arrayBuffer()
    if(!new TextDecoder('latin1').decode(bytes).includes('word/document.xml'))continue
    await storeDraft(f,f.name,{title:f.name.slice(0,-5),imported:true});ok++
   }catch{}
  }
  await loadWords()
  msg.textContent='已添加 '+ok+' 份。'+(ok<files.length?'部分文件未导入，请检查空间和文件格式。仅支持 16 MB 以内的 .docx 文件。':'')
 }finally{btn.disabled=false}
}

function showMine(){
 fillMyCases()
 $('#word-status').textContent=''
 loadWords()
 personal.showModal();personal.scrollTop=0
}
function fillMyCases(){
 restoreRemoved.hidden=!removed.size
 $('#who').textContent=user.name
 restoreRemoved.hidden=!removed.size
 const mine=temp.filter(c=>!removed.has(c.id)).sort((a,b)=>b.created-a.created)
 $('#my-count').textContent=mine.length?'共 '+mine.length+' 条案例，按添加时间从新到旧排列。':'这里会保留你添加的案例和截图。'
 const box=$('#my-list');box.replaceChildren()
 for(const c of mine){
  const a=link('','#'+c.id,'mine-row'),details=el('div')
  const state=pendingEdit(c)?'修改未同步':publishedMatch(c)?'已公开':'仅本机'
  details.append(el('b','',c.title),el('small','',groups[c.group].querySelector('h2').textContent+' · '+state+' · '+new Date(c.created).toLocaleDateString('zh-CN')))
  a.append(photo(c.images[0],''),details);a.onclick=e=>{e.preventDefault();personal.close();jump(c.id)}
  if(state!=='已公开'){
   const row=el('div','private-case-row')
   const send=button('发布给所有人',()=>{personal.close();publish(c)},'outline')
   row.append(a,send);box.append(row)
  }else box.append(a)
 }
}
$('#mine').onclick=showMine
$('#back-guide').onclick=()=>personal.close()
$('#mine-add').onclick=()=>{personal.close();$('#add-case').click()}
function resetPage(){
 user=null;temp=[];$('#top').hidden=true
 all('dialog[open]').forEach(d=>d.close())
 history.replaceState(null,'',location.pathname+location.search)
 location.reload()
}
$('#logout').onclick=async()=>{
 try{await clearSession()}
 catch{$('#backup-info').textContent='未能退出，请检查浏览器存储权限后重试。';return}
 sessionChannel?.postMessage('logout')
 resetPage()
}
async function checkSession(){
 if(!user||!persistent)return
 try{
  const saved=await records(o=>o.get(sessionId))
  if(user&&saved?.account!==user.id)resetPage()
 }catch{resetPage()}
}
if(sessionChannel)sessionChannel.onmessage=e=>{
 if(e.data==='logout'&&user)resetPage()
 else checkSession()
}
window.addEventListener('pageshow',e=>{if(e.persisted)checkSession()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSession()})
$('#backup').onclick=async()=>{
 const b=$('#backup'),hint=$('#backup-info')
 b.disabled=true
 try{
  const id=user.id,profile=await records(o=>o.get(id)),rows=await records(o=>o.getAll(range(id)))
  const drafts=await getDrafts(id)
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'guide-private-v1',profile,rows,drafts})],{type:'application/json'}))
  const a=link('',url);a.download='活动手册备份-'+new Date().toISOString().slice(0,10)+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  hint.textContent='备份包含 '+rows.length+' 条个人案例、'+drafts.length+' 份 Word 草案。请妥善保管文件并记住手册密码。'
 }catch{hint.textContent='未能导出备份，请稍后重试。'}
 finally{b.disabled=false}
}
function extract(s){
 const m=s.trim().match(/https?:\/\/[^\s<>"'，。！？、；【】《》]+/i)
 if(!m)return ''
 try{const u=new URL(m[0].replace(/[)）\],.]+$/,''));if(u.username||u.password)return '';if(u.hostname==='xhslink.com'||u.hostname.endsWith('.xiaohongshu.com'))u.protocol='https:';return u.href}catch{return ''}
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
function jump(id){const own=temp.find(c=>c.id===id);if(own)id=publishedMatch(own)?.id||id;const item=document.getElementById(id);if(!item)return;history.replaceState(null,'','#'+id);item.scrollIntoView({block:'start',behavior:'instant'})}

// Keep this published reference available even if a remote gallery is offline.
function publishedStreet(){
 const p=library.find(p=>p.url.endsWith('20250919_219630.html'))
 return {id:'case-ae7e7376f7da4ce3b39a8f74a0559a92',created:Date.parse('2026-12-22T00:00:00+08:00'),addedBy:'郝康含',images:[resultCover(p)],group:p.group,goals:[0],title:p.title,author:p.source,url:p.url,text:p.summary,record:'',use:''}
}
function publishedMatch(c){
 return shared.find(x=>x.id===c.id||(!c.sourceId&&x.id===street.id&&x.title===c.title&&x.url===c.url&&x.text===c.text&&x.author===c.author&&x.addedBy===c.addedBy&&!c.use&&!c.record&&c.group===x.group&&String(c.goals)==='0'))
}
let removed=new Set(),editingSource=null
const originals=all('article[id^="p"]').map(article=>{
 const id=article.id
 const nodes=[article,...all('a[href="#'+id+'"]')].map(node=>{
  const marker=document.createComment(id)
  node.before(marker)
  return {node,marker}
 })
 return {article,id,nodes}
})
// Store display preferences outside the public case payload and private case index.
async function saveRemoved(next){
 const id='hidden-'+user.id
 const record=await seal(user.key,id,[...next])
 await records(o=>o.put(record),'readwrite')
 removed=next
}
async function loadRemoved(){
 try{
  const r=await records(o=>o.get('hidden-'+user.id))
  removed=new Set(r?await unlock(user.key,r):[])
 }catch{removed=new Set()}
}
const restoreRemoved=button('恢复已移除的公开案例',async()=>{
 try{await saveRemoved(new Set());render();personal.close();notify('已恢复公开案例。')}
 catch{notify('无法恢复，请检查本机存储。')}
},'outline')
$('.personal-actions').append(restoreRemoved)
function publicLink(c){
 const href=base+'#'+c.id
 $('#shared-name').textContent=c.title
 $('#shared-url').href=href;$('#shared-url').textContent=href
 $('#copy-shared').textContent='复制案例链接'
 $('#copy-shared').onclick=async()=>{
  try{await navigator.clipboard.writeText(href);$('#copy-shared').textContent='链接已复制'}
  catch{prompt('复制案例链接',href)}
 }
 $('#public-link').showModal()
}
$('#public-link .close').onclick=()=>$('#public-link').close()
async function removeCase(c,local){
 const message=local?'删除本机案例「'+c.title+'」？'+(c.sourceId?'删除后会重新显示公开原版。':''):'从当前账号移除「'+c.title+'」？其他人仍能查看，可在「我的」中恢复。'
 if(!confirm(message))return
 try{
  if(local){await db('delete',c.id);temp=temp.filter(x=>x.id!==c.id)}
  else await saveRemoved(new Set([...removed,c.id]))
  if(location.hash==='#'+c.id)history.replaceState(null,'',location.pathname+location.search)
  render();notify(local?'已删除本机案例。':'已从当前账号移除，可在「我的」中恢复。')
 }catch{notify('操作未完成，请检查本机存储。')}
}
// The original cards share a sprite. Read the same region shown by the cover button.
async function originalData(article){
 const pic=article.querySelector('.zoom'),css=getComputedStyle(pic)
 const src=new URL(css.backgroundImage.slice(5,-2),location.href)
 if(src.origin!==location.origin)throw Error()
 const im=new Image();im.src=src.href;await im.decode()
 const [w,h]=css.backgroundSize.split(' ').map(parseFloat)
 const sw=im.naturalWidth*100/w,sh=h?im.naturalHeight*100/h:sw*4/3
 const sx=(im.naturalWidth-sw)*parseFloat(css.backgroundPositionX)/100
 const sy=(im.naturalHeight-sh)*parseFloat(css.backgroundPositionY)/100
 const canvas=document.createElement('canvas');canvas.width=Math.round(sw);canvas.height=Math.round(sh)
 canvas.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,canvas.width,canvas.height)
 const parts=[...article.querySelectorAll('p,h4')],body=[]
 let use='',record=''
 for(const p of parts){
  const label=p.querySelector('strong')?.textContent
  if(label==='校园用法')use=p.textContent.slice(label.length)
  else if(label==='建议记录')record=p.textContent.slice(label.length)
  else body.push(p.textContent)
 }
 const meta=article.querySelector('.meta')
 const author=meta.lastChild.textContent.trim()
 return {id:article.id,title:article.querySelector('h3').textContent,author:author.includes('截图未显示')?'':author,
  text:body.join('\n'),use,record,group:groups.indexOf(article.closest('section')),goals:[...article.querySelectorAll('.actions span a')].map(x=>Number(x.hash.slice(2))-1),
  url:article.querySelector('.actions>a').href,images:[canvas.toDataURL('image/png')],addedBy:article.querySelector('.credit').textContent.replace('添加人：','')}
}
function caseButtons(c,local,article=null){
 const controls=el('div','edit-options')
 const edit=button('编辑',async()=>{
  if(writing.has(c.id))return notify('请等待本次同步完成。')
  if(local||ownedCopy(c.id)){openEditor(ownedCopy(c.id)||c);return}
  edit.disabled=true
  try{
   const source=article?await originalData(article):c
   if(!user||editor.open)return
   openEditor({...source,id:'case-'+crypto.randomUUID().replaceAll('-',''),sourceId:c.id,addedBy:user.name},true)
  }catch{notify('封面暂时无法读取，请刷新后重试。')}
  finally{edit.disabled=false}
 })
 controls.append(button('查看图片',()=>article?article.querySelector('.zoom').click():view(c)),edit,
  button(local?'发布给所有人':'复制分享链接',()=>local?publish(c):publicLink(c)),button('删除',async()=>{
   if(writing.has(c.id))return notify('正在同步，请稍候。')
   const own=ownedCopy(c.id)
   if(own){
    if(!confirm('删除「'+c.title+'」的共享版本和本机副本？其他人也将看不到这条案例。'))return
    if(await writeCloud(own,true))history.replaceState(null,'',location.pathname+location.search)
    return
   }
   removeCase(c,local)
  }))
 const analyze=button('分析参考',()=>{
  const source=article?{
   id:c.id,title:c.title,group:groups.indexOf(article.closest('section')),
   goals:[...article.querySelectorAll('.actions span a')].map(a=>Number(a.hash.slice(2))-1),
   url:base+'#'+c.id
  }:c
  window.openActivityPlan(source)
 })
 analyze.setAttribute('aria-haspopup','dialog')
 controls.append(analyze)
 return controls
}
for(const {article,id} of originals){
 const c={id,title:article.querySelector('h3').textContent}
 article.querySelector('.actions').after(caseButtons(c,false,article))
}

function display(c,local){
 const id=c.id,a=link('','#'+id,'pic added');a.title=c.title;a.setAttribute('aria-label',c.title);a.append(photo(c.images[0],c.title));strip.prepend(a)
 const article=el('article','entry added');article.id=id
 const fig=el('figure'),z=button('',()=>view(c),'zoom')
 z.setAttribute('aria-label','放大'+c.title);z.append(photo(c.images[0],c.title))
 const caption=el('figcaption','',c.images.length===1?'点击放大封面':c.images.length+' 张图片，点击放大')
 caption.append(el('span','credit','添加人：'+(safeName(c.addedBy)||'未署名')))
 fig.append(z,caption)
 const panel=el('div'),h=el('h3','',c.title)
 if(local)h.append(el('span','local-note',pendingEdit(c)?'修改未同步':'仅本机'))
 else if(![street.id,...staticCases.map(x=>x.id)].includes(c.id))h.append(el('span','sync-credit','已共享'))
 panel.append(h)
 if(c.author)panel.append(el('div','meta',c.author))
 if(c.text)panel.append(el('p','body-copy',c.text))
 for(const [name,t] of [['校园用法',c.use],['建议记录',c.record]])if(t){const p=el('p','body-copy');p.append(el('strong','',name),t);panel.append(p)}
 const acts=el('div','actions'),ext=link(c.url&&!c.url.startsWith('https://www.xiaohongshu.com/search_result?')?'打开原帖':'在小红书搜索这条笔记',c.url||'https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent((c.title+' '+(c.author||'')).trim())+'&type=51')
 ext.target='_blank';ext.rel='noopener noreferrer'
 const badges=el('span');c.goals.forEach(i=>{badges.append(link(goals[i],'#l'+(i+1)))});acts.append(badges,ext);panel.append(acts)
 const ctl=caseButtons(c,local)
 panel.append(ctl);article.append(fig,panel);groups[c.group].querySelector('.lead').after(article)
 for(const i of c.goals)$('#l'+(i+1)+' .refs').prepend(link(c.title,'#'+id,'added'))
}
function render(){
 all('.added').forEach(n=>n.remove())
 const ids=new Set(shared.map(c=>c.id))
 const drafts=temp.filter(c=>!publishedMatch(c)||pendingEdit(c))
 const suppressed=new Set([...removed,...drafts.map(c=>c.sourceId).filter(Boolean)])
 for(const {id,nodes} of originals){
  for(const {node,marker} of nodes){
   if(suppressed.has(id))node.remove()
   else if(!node.isConnected)marker.after(node)
  }
 }
 const items=[...shared.filter(x=>!pendingEdit(ownedCopy(x.id)||{})),...drafts].filter(c=>!suppressed.has(c.id)).sort((a,b)=>a.created-b.created)
 for(const c of items)display(c,!ids.has(c.id)||pendingEdit(c))
 renderRecent()
 $('.tag span').textContent=strip.children.length+' 条收藏　/　4 类玩法'
 groups.forEach(g=>{$('nav a[href="#'+g.id+'"] span').textContent=g.querySelectorAll('article').length+' 条'})
 if(typeof panel!=='undefined'&&!panel.hidden)renderPosts();if(items.length)$('header + .strip + small').textContent='点击封面查看案例。标有“仅本机”的内容不会随网址分享。'
}
groups.forEach((g,i)=>$('#cgroup').add(new Option(g.querySelector('h2').textContent,String(i))))
goals.forEach((title,i)=>{const l=el('label'),b=el('input');b.type='checkbox';b.value=i;l.append(b,title);$('#targets').append(l)})
function tips(){const u=extract($('#curl').value);$('#link-note').textContent=u?'已识别网址 · '+new URL(u).hostname:$('#curl').value.trim()?'请粘贴含 http:// 或 https:// 的网址。':'不填链接时，按标题在小红书搜索。'}
$('#curl').oninput=tips
$('#curl').addEventListener('change',()=>{const v=$('#curl').value;const u=extract(v);if(!u)return;const name=v.split(/https?:\/\//i)[0].replace(/^\d+\s+/,'').split('发布了一篇笔记')[0].replace(/[，,。!！\s]+$/,'').trim();if(!$('#ctitle').value&&name.length>=3&&name.length<=70&&!/复制|小红书|打开/.test(name))$('#ctitle').value=name;$('#curl').value=u;tips()})
// Work exclusively with the uploaded pixels. An ambiguous match must not be passed off as a verified URL.
function decodeShots(pages){
 const normalize=t=>t.replace(/[ＡA][1lＩ](?=[\u3400-\u9fff+＋]|$)/gi,'AI').replace(/^[?、·：:]+/,'').replace(/一[句向]适海报/g,'一句话海报').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1').trim()
 const ignore=/^(?:已关注|关注|互相关注|粉丝|小红书|关注我|赞|评论|收藏|分享|热门|推荐|笔记|图片|展开|编辑|复制链接|返回|搜索|首页|消息|发现|更多|发消息|IP属地.*|编辑于.*|发布于.*|说点什么.*|共\s*\d+\s*条评论|作者赞过|长按.*|[\d:.： /%年月日-]+|[.。…·]+|[0-9.万wWkK]+[☆★][\d.万]+评论)$/
 let heading='',author='',best=0,url='',content=[],qr=''
 for(let page=0;page<pages.length;page++){
  const {rows,width,height,code}=pages[page]
  const all=rows.map(o=>({...o,t:normalize(o.text)})).filter(o=>o.t)
  const raw=all.map(o=>o.t).join('\n')
  if(/添加案例|原帖链接或小红书分享文字/.test(raw)&&/保存到本机|案例标题|选择截图/.test(raw)&&/实验室目标|校园用法|自动搜帖/.test(raw))return {problem:'这是添加案例窗口的截图。请选择里面那篇笔记的原始截图，以免把表单文字当成案例。'}
  if(width>height*1.7&&all.filter(o=>o.y>.68&&o.t.length>=8).length>2)return {problem:'这张图里可能有多篇笔记。请逐篇截图添加，同一篇的多张图片可以一起选。'}
  const xhsLink=t=>{const m=t.match(/https?:\/\/(?:(?:www\.|m\.)?xiaohongshu\.com\/(?:explore|discovery\/item)\/[a-z0-9]{24}|xhslink\.com\/(?:[a-z]\/)?[a-z0-9]{5,})(?:\?[\w.%=&+-]+)?/i);return m?m[0].replace(/^http:/,'https:'):''}
  url=url||xhsLink(code||'')||xhsLink(raw)
  const follow=all.find(o=>/^(?:已|互相)?关注$/.test(o.t)&&o.y<.23)
  let person=follow&&all.filter(o=>o.r<=follow.x+.012&&o.t.length<32&&!ignore.test(o.t)&&Math.abs(o.cy-follow.cy)<Math.max(o.h,follow.h)*.55&&o.score>.69).at(-1)
  if(!author&&person)author=person.t.replace(/^[@·]+/,'')
  const side=!!(person&&person.x>.36&&width>height*.86&&all.filter(o=>o.x>person.x-.14).length>=4)
  const foot=all.find(o=>o.y>.5&&/^(说点什么|共\d+条评论|发布于|编辑于)/.test(o.t))
  let data=all.filter(o=>o!==person&&o.t.length>=2&&!ignore.test(o.t)&&(!foot||o.cy<foot.cy-.003)&&o.score>.64&&(!follow||o.cy>follow.cy+.005)&&(!side||o.x>=person.x-.12)&&!/https?:\/\/|小红书号|^[·.\d]+[万kKwW]$|^[#＃]/.test(o.t))
  if(!data.length)continue
  const key=/AI|人工智能|黑客松|展览|互动|装置|大赛|征集|年会|开[放学]日|体验|联名|艺术|策划|共创|海报|分享会|活动|工作坊|作品展|交换局|市集|项目|团建|招新|挑战|破冰|玩法|招募|游戏|展览|创意|比赛|训练营|发布会|设计|校园|展会|创业|故事|社团|大会|游园|品牌|线下|快闪|拍照|打卡|路演|实战|交流|展陈|派对|手作|互动墙|人生|交流会/i
  const median=data.map(o=>o.h).sort((a,b)=>a-b)[Math.floor(data.length/2)]
  const grade=(o,i)=>{
   let n=o.score*2+(key.test(o.t)?4:0)+(o.t.length>=5&&o.t.length<34?2:0)+Math.min(o.h/median,2)
   if(i===0)n+=side?7:1.5
   if(!side&&o.y>.42&&o.x<.15&&o.h>=median*.85)n+=2.3
   if(o.x>.47&&!side)n-=1.6
   if(/[，。；]$/.test(o.t)||/^(?:大家|如果|我们|今天|这次|每个|为了|首先|还有|希望|本次|点击|评论区|参与方式|活动时间|活动地点|时间|地点|日期|报名|欢迎|步骤|第[一二三四五]|地址|规则|具体|材料|预算)/.test(o.t))n-=3
   if(o.t.length<=3)n-=1.8
   if(o.score<.77)n-=3
   return n
  }
  let winner=0
  for(let i=1;i<data.length;i++)if(grade(data[i],i)>grade(data[winner],winner))winner=i
  const first=data[winner];let title=first.t
  const next=data[winner+1]
  if(next&&first.r>.84&&Math.abs(next.x-first.x)<.05&&next.h>first.h*.91&&next.t.length<12&&next.cy-first.cy<first.h*1.45&&!/[。！？!?]$/.test(title)&&!/[，。]/.test(next.t))title+=next.t
  if(!heading&&title.length>1){heading=title;best=first.score}
  const useful=data.filter(o=>!heading.includes(o.t)&&!/^.{0,5}[：:]\s*$/.test(o.t)&&o.score>.71&&!/^(©|www\.|@|[0-9]+[.:：]\d+|小红书)/i.test(o.t)&&o.t.length>2)
  for(const o of useful)if(!content.includes(o.t))content.push(o.t)
 }
 if(!heading)return {problem:'没有读到清楚的帖子标题。请换有标题或正文的原图，或直接粘贴小红书分享文字。'}
 const title=heading.slice(0,76),txt=content.join(' '),keywords=title+' '+txt
 const patterns=[
 [/互动(装置|墙|展|体验|空间)|装置艺术|沉浸式|互动打卡|快闪店|开放日|体验展|展陈|打卡点|装置设计|展览|展馆|艺术展|展台|投票墙|留言墙|展会|展区|参观|展厅|互动游戏墙|拍照墙|创意市集|互动区|体验区|灯光秀|嘉年华|游园会|互动大屏|装置/gi,/视觉|布展|展示|开放周|博览|博物馆|墙|空间|打卡|市集|游园|体验|布置|互动|展板/g],
 [/联动|联名|跨界|跨品牌|品牌合作|作品征集|有奖征集|创意征集|征集|征稿|投稿|话题挑战|品牌营销|品牌活动|品牌策划|文创大赛|海报大赛|创意大赛|品牌推广|校园IP/g,/品牌|推广|同款|主题|创意赛|广告|IP形象|话题|合作|文创|评选|商家|联合|投票|行业|赞助/g],
 [/小游戏|交换局|破冰|团建|工作坊|社群|分享会|见面会|茶话会|交流会|共创|交友|年会|迎新|招新|招募|招人|招队友|组队|找搭子|招贤|沙龙|训练营|开放麦|共学|社团|游戏局|手作|座谈会|读书会|联谊|同好|实训|培训|经验分享|课程|桌游|半成品/g,/游戏|交流|成员|分享|伙伴|兴趣|互动环节|招收|团队|聚会|轮流|挑战|报名|共建|招录|社交|人才|带教|教学|同学|晚会/g],
 [/黑客松|hackathon|项目实践|项目展示|开发赛|编程赛|创客大赛|创作大赛|创新大赛|应用大赛|开发大赛|作品展|原型|路演|项目实战|作品展示|demo|短电影|成果展|实战赛|试用|实测|孵化|成果转化|产品发布|创业大赛|校企合作/gi,/比赛|参赛|评委|作品|开发|技术赛|上线|搭建|项目|产品|实战|创业|模型|落地|测试|编程|代码|实践/g]]
 const score=(s,r)=>new Set(s.match(r)||[]).size
 const values=patterns.map(([a,b])=>score(title,a)*10+score(title,b)*3+Math.min(score(txt,a),4)*3+Math.min(score(txt,b),5))
 let group=values.indexOf(Math.max(...values))
 if(!Math.max(...values))group=2
 const labs=[/品牌宣传|打卡|体验展|开放日|互动装置|互动墙|推广|宣传|联名|联动|快闪|迎新|嘉年华|摆摊|路人|征集|展览|科普|游客|游园|市集|展陈|展会/g,/招新|招募|招录|招人|校招|招聘|找队友|找搭子|招队友|招收|申请入组|选拔|面试|组队|人才|纳新|招贤|入团|入会/g,/工作坊|学习|训练营|集训|实训|课程|教学|经验分享|分享会|共学|技能|培训|交流会|交换局|沙龙|技术分享|知识|技巧|实践课|团建|破冰|小游戏/g,/项目实践|开发|项目|原型|路演|测试|试用|黑客松|hackathon|产品|用户反馈|迭代|作品|编程|创作|实战|比赛|大赛|demo|短电影|需求/gi,/校企|孵化|合作|试点|转化|签约|商业化|企业|产业|投资|创业|落地|品牌联名|跨界|联合主办|联动|赞助|联名|资源对接|成果转让/g]
 const ranks=labs.map((r,i)=>({i,v:score(title,r)*5+Math.min(3,score(txt,r))*2}))
 const primary=[0,0,2,3][group]
 ranks[primary].v+=3
 if(/招新|招募|纳新|校招|招收|招人|招贤/.test(title))ranks[1].v+=10
 if(/成果转化|项目孵化|合作对接|校企合作|产学研/.test(title))ranks[4].v+=10
 const chosen=ranks.sort((a,b)=>b.v-a.v).filter((v,i)=>i===0||v.v>=3).slice(0,2).map(v=>v.i)
 const labels=content.filter(t=>t.length<23&&/猜提示词$|大挑战$|大作战$|赛$|计划$|环节$|互动区$|体验区$|工作坊$|装置$|第.站|交流会$|展区$|市集$/.test(t)&&!/[。！？，]/.test(t)&&!/^让|我们|大家/.test(t))
 const prose=[]
 for(const t of content){
  if(labels.includes(t)||/^(如果你|更多|收藏|点赞|说点什么|同时关注|地址[：:]|时间[：:]|我们整理了)/.test(t))continue
  const last=prose.at(-1)
  if(last&&!/[。！？；]$/.test(last)&&(/^[，。、]/.test(t)||/[，、的与和将向给地及了把或在]$/.test(last)||t.length<=5))prose[prose.length-1]+=t
  else prose.push(t)
 }
 const notes=prose.filter(t=>t.length>=6).map((s,i)=>({s,v:/分组|得分|提示词|每人|每组|每队|组队|现场|大屏|道具|互动墙|投票|设计|观众|参与者/.test(s)?3:/参与|互动|邀请|活动|体验|利用|使用|主题|作品|生成/.test(s)?1:0,i})).sort((a,b)=>b.v-a.v||a.i-b.i).slice(0,labels.length>1?3:4).sort((a,b)=>a.i-b.i).map(o=>o.s)
 let detail=labels.length>=2?'截图中的环节包括'+labels.slice(0,6).join('、')+'。':''
 if(notes.length)detail+=(detail?'\n':'')+notes.map(s=>/[。！？；]$/.test(s)?s:s.replace(/[，、；]$/,'')+'。').join('').trim()
 if(!detail)detail=content.slice(0,7).join(' ')
 const use=['在开放日设置体验点，让来访者动手参与，再请他们留下一个想解决的问题。','围绕校园里的真实场景发起征集，邀请合作方和同学一起挑选值得展示的作品。','先由一组同学示范，再轮换角色，让新成员也能参与并认识队友。','让各组带着作品现场演示，请首次接触项目的同学独立体验，记录改进意见。']
 if(/互动装置|互动墙|装置设计/.test(keywords))use[0]='在实验室开放日布置一面共创墙，请来访者用贴纸、连线或留言表达选择，现场展示不同人的答案。'
 if(/找茬|猜提示词/.test(keywords))use[2]='选几张 AI 生成图，分组猜提示词、找错误，再由主持人揭晓生成过程。'
 if(chosen[0]===1)use[group]='设置岗位体验任务，申请人和项目组双向选岗，活动后一周回访第一次协作情况。'
 if(chosen[0]===4)use[group]='请合作方带来一个真实问题，与项目组约定试用范围、双方负责人和复盘时间。'
 const record=['首次到场人数和完成体验的人数','合格申请人数与入组 30 天后的留存率','独立完成任务的人数与持续参与率','通过试用的作品数和后续修改记录','提供实际支持的合作方数与持续试用情况']
 return {title,author:author.slice(0,50),url,text:detail.slice(0,440),use:use[group],record:record[chosen[0]],group,goals:chosen,certain:best>=.76&&title.length>=4&&Math.max(...values)>=3,keywords}
}
// Local recognition. Each edit session owns its job so slow results never replace a new draft.
let scanEpoch=0,worker=null,shotCache=new Map(),serial=0,inFlight=false,autoValues={},edited=new Set(),archiveID='',autoBusy=false
const scanBtn=$('#readshot'),scanMessage=$('#readnote'),scanView=$('#gotocase'),scanLink=$('#findnote')
const attrs=['title','url','author','text','use','record']
function noteSearch(title,author){
 const query=title.replace(/[|丨｜!！：:「」『』，。#？?~]/g,' ').replace(/\s+/g,' ').trim().slice(0,36)
 return 'https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent((query+' '+(author||'')).trim())+'&type=51'
}
function scanState(msg,loading=false){
 scanMessage.textContent=msg;inFlight=loading;scanBtn.disabled=loading
 scanBtn.hidden=!pics.length;scanBtn.textContent=loading?'识别中…':'重新识别'
 $('#readprogress').hidden=!loading
 all('#case-form button[type=submit]').forEach(b=>b.disabled=autoBusy||(loading&&b.value!=='local'))
 form.querySelector('[value=local]').textContent=loading?'跳过识别，存到主页':'保存到本机'
 $('#post-search').disabled=loading
}
function stopScan(){
 scanEpoch++;if(worker&&inFlight){worker.terminate();worker=null;shotCache.clear()}
 scanState('');scanLink.hidden=true;scanView.hidden=true
}
function resetShot(c){
 stopScan();edited=new Set();autoValues={};archiveID='';shotCache.clear()
 if(c){attrs.forEach(k=>{if(c[k])edited.add(k)});edited.add('goals');edited.add('group')}
 scanState(c?'可重新识别原图，已填写的内容会保留。':'截图在浏览器中识别，公开前请检查隐私信息。')
}
for(const k of [...attrs,'group'])$('#c'+k).addEventListener('input',()=>edited.add(k))
$('#targets').addEventListener('change',()=>edited.add('goals'))
function getWorker(){
 if(!worker)worker=new Worker('ocr/scan.js?v=5')
 return worker
}
function scanJS(blob,epoch,position){
 return new Promise((resolve,reject)=>{
  const id=++serial,w=getWorker()
  let to=setTimeout(()=>{if(w===worker){w.terminate();worker=null}reject(Error('加载超时，请重试。'))},60000)
  w.onerror=()=>{clearTimeout(to);w.terminate();if(w===worker)worker=null;reject(Error('组件加载失败。'))}
  w.onmessage=e=>{
   if(e.data.status&&epoch===scanEpoch){scanState(e.data.status,true);return}
   if(e.data.id!==id||epoch!==scanEpoch)return
   if(e.data.progress!==undefined){scanState('正在识别第 '+position+' 张截图 · '+e.data.progress+'%',true);return}
   clearTimeout(to);w.onmessage=null;w.onerror=null
   if(e.data.error){w.terminate();worker=null;reject(Error(e.data.error))}else resolve(e.data)
  }
  w.postMessage({id,blob})
 })
}
async function readOne(src,epoch,i){
 if(shotCache.has(src))return shotCache.get(src)
 const blob=await fetch(src).then(r=>r.blob())
 if(epoch!==scanEpoch)return
 const item=await scanJS(blob,epoch,i)
 if('BarcodeDetector' in window)try{
  const qr=await new BarcodeDetector({formats:['qr_code']}).detect(blob)
  item.code=qr.map(q=>q.rawValue).join('\n')
 }catch{}
 if(epoch===scanEpoch)shotCache.set(src,item)
 return item
}
function matchOriginal(result){
 const norm=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
 const target=norm(result.title)
 const saved=[...shared,...temp].find(c=>c.id!==editID&&((result.url&&c.url===result.url)||(target.length>=5&&norm(c.title)===target&&(!result.author||!c.author||norm(c.author)===norm(result.author)))))
 if(saved)return saved.id
 const known=[/郎园.*AI/i,/kimi.*manner/i,/你的AI能让路人玩|练摊市集/i,/三百六十行.*AI路/i,/胡思乱造大会/,/PinkYeahLAB|北京AI线下活动来啦/i,/AI短电影CORE计划/i,/腾讯音乐首届高校AI/i,/理想工作的开放想象/,/零成本AI主题小游戏.*2026年会/i]
 const n=known.findIndex(rx=>rx.test(result.title.replace(/\s/g,'')))
 const baseId='p'+n
 return n<0?'':temp.find(c=>c.sourceId===baseId)?.id||(removed.has(baseId)?'':baseId)
}
function fillResults(result){
 for(const key of attrs){
  const field=$('#c'+key)
  if(!edited.has(key)&&(!field.value||field.value===autoValues[key])){field.value=result[key];autoValues[key]=result[key]}
 }
 if(!edited.has('group'))$('#cgroup').value=result.group
 if(!edited.has('goals'))all('#targets input').forEach((f,i)=>f.checked=result.goals.includes(i))
 tips()
}
function updateJump(){
 const input=$('#ctitle').value.trim(),url=extract($('#curl').value)
 scanLink.hidden=!input&&!url
 scanLink.href=url||noteSearch(input,$('#cauthor').value.trim())
 scanLink.textContent=url?'打开识别到的原帖':'按标题在小红书查找'
}
for(const k of ['title','author','url'])$('#c'+k).addEventListener('input',updateJump)
function currentForm(){
 const prev=temp.find(x=>x.id===editID)||editingSource
 const c={id:editID||'case-'+crypto.randomUUID().replaceAll('-',''),created:editingSource?Date.now():prev?.created||Date.now(),sourceId:prev?.sourceId,addedBy:contributor(prev),images:[...pics],group:Number($('#cgroup').value),goals:all('#targets input:checked').map(x=>Number(x.value))}
 for(const k of attrs)c[k]=$('#c'+k).value.trim()
 c.url=extract(c.url)
 return c
}
async function scanShots(force=false){
 if(processing||!pics.length||!editor.open)return
 stopScan()
 const epoch=scanEpoch,inputs=[...pics]
 if(force)shotCache.clear()
 scanState('正在准备识别。首次加载约 26 MB，可跳过识别直接保存图片。',true)
 let ans
 try{
  const pages=[]
  for(let i=0;i<inputs.length;i++){
   if(epoch!==scanEpoch)return
   if(i)scanState('正在识别第 '+(i+1)+' 张截图…',true)
   pages.push(await readOne(inputs[i],epoch,i+1))
  }
  if(epoch!==scanEpoch||!editor.open||processing)return
  ans=decodeShots(pages)
 }catch(e){
  if(epoch!==scanEpoch)return
  console.warn('本机识别未完成',e.message)
  scanState('识别未完成。可重试，或换用支持 WebAssembly 的新版浏览器。图片已保留。')
  return
 }
 if(ans.problem){scanState(ans.problem);return}
 const same=matchOriginal(ans)
 fillResults(ans);updateJump()
 const c=currentForm(),locationName=groups[c.group].querySelector('h2').textContent+' · '+c.goals.map(i=>'L'+(i+1)).join('、')
 const suffix=c.url?'已生成原帖按钮。':'未读到原帖网址，已生成小红书搜索按钮。'
 if(same&&!editID){
  scanState('手册里已收录，未重复添加。'+suffix)
  scanView.textContent='查看已收录案例';scanView.hidden=false
  scanView.onclick=()=>{editor.close();jump(same)}
  return
 }
 if(!ans.certain||!$('#auto-store').checked||!valid(c)||!!editID&&editID!==archiveID||!c.goals.length||($('#curl').value&&!c.url)){
  scanState('建议归入'+locationName+'。'+suffix+'确认后保存。');return
 }
 autoBusy=true
 try{
  await db('put',c)
  temp=temp.filter(x=>x.id!==c.id);temp.push(c);render()
  if(epoch!==scanEpoch)return
  editID=archiveID=c.id
  changed=false
  scanState('')
  editor.close();jump(c.id)
  if($('#auto-public').checked)await writeCloud(c)
  else notify('已自动存到本机 · '+locationName+'。'+suffix)
 }catch{scanState('已识别。浏览器存储不可用，请检查剩余空间或网站权限。')}
 finally{autoBusy=false;all('#case-form button[type=submit]').forEach(b=>b.disabled=inFlight)}
}
scanBtn.onclick=()=>scanShots(true)
editor.addEventListener('close',()=>{stopScan();shotCache.clear()})
function photoChange(){
 if(!pics.length){stopScan();if(!editID){for(const key of attrs)if(!edited.has(key))$('#c'+key).value='';if(!edited.has('goals'))all('#targets input').forEach(b=>b.checked=false);autoValues={};tips()}scanState('请添加原帖截图。');return}
 scanShots()
}
function previews(){
 $('#thumbs').replaceChildren()
 pics.forEach((src,i)=>{const box=el('div'),row=el('div');row.append(i?button('设封面',()=>{pics.unshift(...pics.splice(i,1));changed=true;previews();photoChange()},''):el('span','','封面'),button('移除',()=>{pics.splice(i,1);changed=true;previews();photoChange()},''));box.append(photo(src,'截图 '+(i+1)),row);$('#thumbs').append(box)})
 $('#shot-tip').textContent=pics.length?'已选择 '+pics.length+' 张图片':''
}
function openEditor(c,fromPublic=false){
 editingSource=fromPublic?c:null
 form.reset();fail('');editID=c?.id||'';pics=c?[...c.images]:[];changed=false
 $('#credit-preview').textContent='添加人：'+(contributor(c)||'未署名')+'。'
 $('#auto-options').hidden=!!c
 $('#auto-public').checked=!c
 const mineShared=!!c?.shareKey
 form.querySelector('[value=local]').hidden=mineShared
 savePreference()
 form.querySelector('[value=release]').textContent=mineShared?'保存并同步修改':'保存并共享'
 $('#ed-title').textContent=mineShared?'编辑共享案例':fromPublic?'编辑个人版本，公开原版保留':c?'编辑本机案例':'添加案例'
 for(const k of ['title','url','author','text','use','record'])$('#c'+k).value=c?.[k]||''
 $('#cgroup').value=String(c?.group??(groups.findIndex(g=>g.getBoundingClientRect().top<=80&&g.getBoundingClientRect().bottom>80)+1||1)-1)
 all('#targets input').forEach((box,i)=>box.checked=c?c.goals.includes(i):false)
 resetShot(c);form.querySelector('[value=local]').textContent='保存到本机';tips();previews();editor.showModal();editor.scrollTop=0
}
$('#add-case').onclick=()=>{
 openEditor()
 if(!worker&&!navigator.connection?.saveData)try{
  const w=getWorker()
  w.onerror=()=>{w.terminate();if(worker===w)worker=null}
  w.postMessage({warm:true})
 }catch{}
}
form.oninput=()=>{changed=true;fail('')}
for(const d of [editor,release,viewer]){
 d.querySelector('.close').onclick=()=>{if(d!==editor||(!processing&&(!changed||confirm('放弃尚未保存的修改？'))))d.close()}
 d.oncancel=e=>{if(d===editor){e.preventDefault();d.querySelector('.close').click()}}
}
async function addPictures(files){
 if(!user||processing||autoBusy||wordView.open)return
 if(!editor.open){
  openEditor()
  if(!confirm('识别成功后，截图、案例内容和署名将公开到共享主页。确定共享？取消则仅保存到本机。')){$('#auto-public').checked=false;savePreference()}
 }
 if(inFlight)stopScan()
 const previousCount=pics.length;fail('');processing=true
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
 }catch(e){fail(e.name==='Error'?e.message:'无法读取图片，请换一张 PNG 或 JPG 截图。')}finally{processing=false;previews();$('#shot').value='';if(pics.length>previousCount)photoChange()}
}
$('#shot').onchange=e=>addPictures([...e.target.files])
$('#drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#shot').click()}}
document.addEventListener('paste',e=>{if(!user||$('#analysis').open||$('#public-link').open||personal.open||release.open||viewer.open||dlg.open)return;const f=[...e.clipboardData.files];if(f.length){e.preventDefault();addPictures(f)}})
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#drop').classList.add('over')}})
document.addEventListener('dragleave',()=>$('#drop').classList.remove('over'))
document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();$('#drop').classList.remove('over');if(user&&!$('#analysis').open&&!$('#public-link').open&&!personal.open&&!release.open&&!viewer.open&&!dlg.open)addPictures([...e.dataTransfer.files])}})
form.onsubmit=async e=>{
 e.preventDefault()
 if(processing||autoBusy)return fail('正在处理图片，请稍候。')
 if(inFlight){
  if(e.submitter?.value!=='local')return fail('识别完成后才能发布。')
  stopScan()
 }
 if(!pics.length)return fail('请先添加一张案例截图。')
 const prev=temp.find(x=>x.id===editID)||editingSource
 const c={id:editID||'case-'+crypto.randomUUID().replaceAll('-',''),created:editingSource?Date.now():prev?.created||Date.now(),sourceId:prev?.sourceId,addedBy:contributor(prev),images:[...pics],group:Number($('#cgroup').value),goals:all('#targets input:checked').map(box=>Number(box.value))}
 for(const k of ['title','url','author','text','use','record'])c[k]=$('#c'+k).value.trim()
 if(c.url&&!extract(c.url))return fail('请填写有效网址，或者留空自动生成搜索链接。')
 if(prev?.shareKey){c.shareKey=prev.shareKey;c.pendingShare=true}
 c.url=extract(c.url);c.title=c.title||c.text.split('\n')[0].slice(0,35)||groups[c.group].querySelector('h2').textContent+' · '+new Date().toLocaleDateString('zh-CN')
 if(!valid(c))return fail('请检查标题、图片和链接格式。')
 try{await db('put',c)}catch{return fail('浏览器没有足够的存储空间或禁止保存。请启用网站存储后再试。')}
 temp=temp.filter(x=>x.id!==c.id);temp.push(c);render();editor.close();jump(c.id)
 if(e.submitter?.value==='release'||prev?.shareKey||(!e.submitter&&$('#auto-public').checked))await writeCloud(c);else notify('已保存到本机。点击“发布给所有人”即可共享。')
}
function publish(c){
 const {sourceId}=c,payload=publicFields(c)
 publishing=payload;$('#pub-name').textContent=c.title+(sourceId?'（作为新案例发布）':'');$('#fname').textContent=c.id+'.json';$('#pub-msg').textContent=''
 $('#web-publish').hidden=manager;$('#local-publish').hidden=!manager;$('#send-case').disabled=false;release.showModal()
}
$('#share-now').onclick=async()=>{
 const target=temp.find(x=>x.id===publishing.id)
 if(!target)return
 const btn=$('#share-now')
 btn.disabled=true;$('#pub-msg').textContent='正在同步到共享主页…'
 try{
  if(await writeCloud(target))release.close()
  else $('#pub-msg').textContent='未能同步。案例已保留在本机，请重试或通过 GitHub 发布。'
 }finally{btn.disabled=false}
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

const syncBase='https://weavelab-case-sync-hkh168.business-wor-5673.chatgpt.site/cases'
const cloud=new Map(),writing=new Set()
let staticCases=[],reading=false,changes=0
const syncText=el('span','','正在更新共享案例…')
const syncNow=button('刷新共享内容',()=>refreshCloud(true),'sync-now')
const syncBar=el('div','sync-bar')
syncBar.append(syncText,syncNow)
$('#toggle-covers').after(syncBar)

const recent=el('div','recent-updates'),recentHead=el('div','recent-head'),recentList=el('div','recent-list')
let showAll=false,wordsOnly=false
const sharedDocs=new Map()
const filterWords=button('共享 Word',()=>{wordsOnly=!wordsOnly;showAll=false;renderRecent()},'filter-words')
const expandUpdates=button('展开全部',()=>{showAll=!showAll;renderRecent()},'more-updates')
recent.id='recent-updates'
recentHead.append(el('b','','最近更新'),filterWords,expandUpdates)
recent.append(recentHead,recentList)
syncBar.after(recent)
function renderRecent(){
 const rows=(wordsOnly?[]:shared).filter(c=>!removed.has(c.id)&&document.getElementById(c.id)).map(c=>({
  id:c.id,title:c.title,addedBy:safeName(c.addedBy)||'未署名',image:c.images[0],
  time:c.updated||c.created,action:c.updated>c.created?'更新了案例':'添加了案例'
 }))
 for(const d of sharedDocs.values())rows.push({...d,word:true,time:d.created,action:'共享了 Word 草案'})
 rows.sort((a,b)=>b.time-a.time)
 recent.hidden=!rows.length&&!wordsOnly
 filterWords.textContent=wordsOnly?'查看全部动态':'共享 Word（'+sharedDocs.size+'）'
 filterWords.setAttribute('aria-pressed',String(wordsOnly))
 expandUpdates.hidden=rows.length<=3
 expandUpdates.textContent=showAll?'收起':'查看全部（'+rows.length+'）'
 expandUpdates.setAttribute('aria-expanded',String(showAll))
 recentList.replaceChildren()
 if(!rows.length&&wordsOnly)recentList.append(el('small','','还没有共享的 Word。可在「我的」中选择一份草案，确认后公开。'))
 for(const row of showAll?rows:rows.slice(0,3)){
  const item=row.word?button('',()=>previewPublicWord(row,item),'recent-item'):link('','#'+row.id,'recent-item')
  const label=el('div'),when=new Date(row.time)
  const date=row.id===street.id?'2026/12/22':when.toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
  label.append(el('b','',row.title),el('small','',row.addedBy+' '+row.action+' · '+date))
  item.append(row.word?el('span','recent-doc','W'):photo(row.image,''),label,el('span','recent-open',row.word?'预览 Word':'查看案例'))
  if(!row.word)item.onclick=e=>{e.preventDefault();jump(row.id)}
  recentList.append(item)
 }
}


function syncWordList(list){
 const rows=list.filter(d=>/^draft-[a-f0-9-]{36}$/.test(d.id)&&typeof d.title==='string'&&safeName(d.addedBy)&&Number.isFinite(d.created))
 const dirty=rows.length!==sharedDocs.size||rows.some(v=>sharedDocs.get(v.id)?.rev!==v.rev)
 if(!dirty)return
 sharedDocs.clear()
 for(const d of rows)sharedDocs.set(d.id,d)
 renderRecent()
 updateShareButtons()
}
async function previewPublicWord(row,item){
 if(item.disabled)return
 item.disabled=true
 const label=item.querySelector('.recent-open')
 label.textContent='读取中…'
 try{
  const doc=await syncRequest('/'+row.id)
  if(!user||!sharedDocs.has(row.id))return
  if(doc.id!==row.id||typeof doc.file!=='string'||!doc.file.startsWith('UEsDB'))throw Error()
  const title=row.title.replace(/\.docx$/i,'')
  const name=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')+'.docx'
  await showProposal([{...row,title,name,file:doc.file,sharedWord:true}],0)
 }catch{notify('暂时无法预览，文件可能已撤回。请刷新共享内容后重试。')}
 finally{item.disabled=false;label.textContent='预览 Word'}
}
function updateShareButtons(){
 for(const btn of all('.word-share')){
  const active=sharedDocs.has(btn.dataset.id)
  btn.textContent=active?'撤回共享':'公开这份 Word'
  btn.classList.toggle('is-shared',active)
 }
}
function wordSharing(d,account){
 const btn=button('',async()=>{
  if(user!==account||btn.disabled)return
  const remove=sharedDocs.has(d.uuid)
  const promptText=remove?'撤回「'+d.title+'」的公开版本？你的本机原件将保留，已经下载的副本无法收回。':
    '公开「'+d.title+'」和署名「'+account.name+'」？\n\n任何人都可以查看和下载完整 Word，包括文档属性、批注和修订记录。请确认有权公开，且文件中没有私人信息。只会共享这一份。'
  if(!confirm(promptText))return
  const row=btn.closest('.word-row')
  const buttons=Array.from(row.querySelectorAll('button,select'))
  buttons.forEach(b=>b.disabled=true)
  const status=$('#word-status')
  status.textContent=remove?'正在撤回共享…':'正在公开这份 Word…'
  try{
   const id=archiveId(account.id,d.uuid)
   const current=await readDraft(await records(o=>o.get(id)),account.id,account.key)
   if(user!==account)return
   if(!current.shareKey){
    if(remove)throw Error()
    current.shareKey=Array.from(bytes(32),b=>b.toString(16).padStart(2,'0')).join('')
    const record=await seal(account.key,id,current)
    await records(o=>o.put(record),'readwrite')
   }
   d.shareKey=current.shareKey
   const meta={title:Array.from(current.title).slice(0,55).join(''),addedBy:account.name}
   const result=await syncRequest('/'+d.uuid,{remove,secret:current.shareKey,item:remove?undefined:{...meta,file:current.file}})
   if(user!==account)return
   if(remove){
    if(!result.ok)throw Error()
    sharedDocs.delete(d.uuid)
   }else{
    if(!result.rev)throw Error()
    sharedDocs.set(d.uuid,{...meta,id:d.uuid,created:result.created,rev:result.rev})
   }
   changes++
   renderRecent()
   status.textContent=remove?'已撤回共享，本机原件仍在。':'已公开，可在主页「最近更新」中预览。'
  }catch{status.textContent='未能确认共享状态，请刷新后重试。本机文件已保留。'}
  finally{buttons.forEach(b=>b.disabled=false);updateShareButtons()}
 },'word-share')
 btn.dataset.id=d.uuid
 return btn
}

function combine(){
 shared=[street,...staticCases,...Array.from(cloud.values(),v=>v.item)]
}
function refreshCards(){
 combine()
 render()
 if(personal.open)fillMyCases()
}
async function syncRequest(path='',body){
 const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(body?30000:12000)}
 if(body)Object.assign(options,{method:'POST',body:JSON.stringify(body)})
 const r=await fetch(syncBase+path,options)
 if(!r.ok)throw Error('sync '+r.status)
 return r.json()
}
async function refreshCloud(manual=false){
 if(!user||reading||location.protocol==='file:')return
 reading=true;syncNow.disabled=true
 const generation=changes
 if(manual)syncText.textContent='正在更新…'
 try{
  const list=await syncRequest()
  if(!Array.isArray(list))throw Error()
  const next=new Map()
  const tasks=list.filter(v=>/^case-[a-f0-9]{32}$/.test(v.id)&&v.id!==street.id&&typeof v.rev==='string')
  let dirty=false,failed=false
  async function worker(){
   while(tasks.length){
    const {id,rev}=tasks.pop()
    const cached=cloud.get(id)
    if(cached?.rev===rev){next.set(id,cached);continue}
    try{
     const item=await syncRequest('/'+id)
     if(item.id!==id||!valid(item)||!safeName(item.addedBy))throw Error()
     next.set(id,{item,rev});dirty=true
    }catch{failed=true;if(cached)next.set(id,cached)}
   }
  }
  await Promise.all(Array.from({length:4},worker))
  if(generation!==changes||!user)return
  syncWordList(list)
  if(dirty||cloud.size!==next.size){
   const anchor=location.hash.slice(1),missing=anchor.startsWith('case-')&&!document.getElementById(anchor)
   cloud.clear()
   for(const [id,v] of next)cloud.set(id,v)
   refreshCards()
   if(missing)jump(anchor)
  }
  syncText.textContent=failed?'部分共享案例暂时未加载，请重试。':'共享内容已更新 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false})
 }catch{syncText.textContent='暂时无法连接共享服务，当前列表可能不全。'}
 finally{reading=false;syncNow.disabled=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCloud()})
window.addEventListener('online',()=>refreshCloud())
setInterval(()=>{if(!document.hidden&&user)refreshCloud()},30000)
function publicFields(c){
 const {id,addedBy,created,title,author,url,text,use,record,goals,group,images}=c
 return {id,addedBy,created,title,author,url,text,use,record,goals,group,images}
}
function ownedCopy(id){return temp.find(x=>x.id===id&&x.shareKey)}
function pendingEdit(c){
 return c.shareKey&&cloud.has(c.id)&&c.pendingShare
}
async function writeCloud(c,remove=false){
 const id=c.id
 if(writing.has(id))return false
 writing.add(id)
 const account=user
 try{
  const local=temp.find(x=>x.id===id)
  if(!local||!user)return false
  if(!local.shareKey){
   local.shareKey=Array.from(bytes(32),b=>b.toString(16).padStart(2,'0')).join('')
  }
  if(!remove){
   local.pendingShare=true
   await db('put',local)
  }
  const payload=publicFields(local)
  syncText.textContent=remove?'正在删除共享案例…':'正在同步「'+local.title+'」…'
  const res=await syncRequest('/'+id,{secret:local.shareKey,remove,item:remove?undefined:payload})
  if(account!==user)return false
  if(remove){
   if(!res.ok)throw Error()
   cloud.delete(id)
   await db('delete',id);temp=temp.filter(x=>x.id!==id)
  }else{
   if(!res.rev)throw Error()
   cloud.set(id,{rev:res.rev,item:{...payload,created:res.created,updated:res.updated}})
   delete local.pendingShare
   await db('put',local)
  }
  changes++
  refreshCards()
  if(!remove)jump(id)
  const msg=remove?'共享案例已删除。':'已同步到共享主页，其他人可在原网址查看。'
  syncText.textContent=msg;notify(msg)
  return true
 }catch(e){
  const msg=remove?'未能确认删除，请刷新后重试。':'共享未完成，已保留本机副本。请点「发布给所有人」重试。'
  if(user===account){refreshCards();syncText.textContent=msg;notify(msg)}
  return false
 }finally{writing.delete(id)}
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
 staticCases=out.filter(x=>x.status==='fulfilled'&&x.value.id!==street.id).map(x=>x.value)
 combine()
 if(out.some(x=>x.status==='rejected'))notify('部分新增案例未能加载，请刷新重试。')
}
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
 info.textContent=(scanning?'正在联网搜索，先展示可用内容。':providers?'搜索于 '+timeLabel+'。':timeLabel?'网络来源暂不可用，显示已整理的参考帖。':'可按玩法筛选，或点击「联网搜索」查找更多帖子。')+(liveCount?' 联网 '+liveCount+' 条，':' ')+'精选 '+(count-liveCount)+' 条。'
 $('#post-xhs').href='https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent(queries[topic]||'校园 AI 活动 创意玩法')+'&type=51'
 all('#post-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===topic+1)))
 $('#post-more').hidden=count<=feedSize;$('#post-more').textContent=first+feedSize>=count?'回到首批':'再看一批'
 $('#post-reload').disabled=scanning;$('#post-reload').textContent=scanning?'搜索中…':timeLabel?'重新搜索':'联网搜索'
 list.replaceChildren()
 for(const p of shown){
 const row=el('div','post-row'),by=el('div','post-by'),title=link(p.title,p.url)
 title.target='_blank';title.rel='noopener noreferrer';by.append(el('b','',topicNames[p.group]),el('span','',p.source),el('span','',p.date||''))
 row.append(by,title)
 if(p.summary)row.append(el('p','',p.summary))
 const foot=el('div','post-by'),saved=[...shared,...temp].find(x=>x.url===p.url)
 foot.append(el('span','',p.live?'联网结果':'精选参考'),button(saved?'查看已加入案例':'＋ 加入并共享',async e=>{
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
 const c={id:'case-'+crypto.randomUUID().replaceAll('-',''),created:Date.now(),addedBy:contributor(),images:[resultCover(p)],group:p.group,goals:[[0],[0,4],[1,2],[3]][p.group],title:p.title,author:p.source,url:p.url,text:p.summary,record:'',use:''}
 if(!valid(c))throw Error('Invalid case')
 await db('put',c);temp.push(c);render();jump(c.id);await writeCloud(c)
}
function showPosts(scroll=true){
 panel.hidden=false;setPostsFolded(false)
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
 try{localStorage.setItem(cacheKey,JSON.stringify({matches,timeLabel,providers,topic}))}catch{}
}
;['全部',...topicNames].forEach((title,i)=>$('#post-tabs').append(button(title,()=>{topic=i-1;pg=0;renderPosts()},'')))
function isFolded(key){
 try{return localStorage.getItem('guide-fold-'+key)==='1'}catch{return false}
}
function saveFold(key,folded){
 try{localStorage.setItem('guide-fold-'+key,folded?'1':'0')}catch{}
}
const downloads=$('#downloads')
downloads.open=!isFolded('downloads')
downloads.addEventListener('toggle',()=>saveFold('downloads',!downloads.open))
function setPostsFolded(folded){
 $('#post-body').hidden=folded
 $('#post-hide').textContent=folded?'展开':'收起'
 $('#post-hide').setAttribute('aria-expanded',String(!folded))
}
$('#post-hide').onclick=()=>{
 setPostsFolded(!$('#post-body').hidden)
 saveFold('posts',$('#post-body').hidden)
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
$('#add-case').onclick=()=>{if(hadDraft){hadDraft=false;editor.showModal();if(pics.length)scanShots()}else oldAdd()}
function restoreSearch(){
 const wanted=new URLSearchParams(location.search).get('posts')
 if(/^[0-4]$/.test(wanted||'')){discover(Number(wanted)-1,true);return}
 try{
  const state=JSON.parse(localStorage.getItem(cacheKey))
  if(Array.isArray(state?.matches)){
   matches=state.matches.filter(p=>siteOK(p)&&typeof p.date==='string')
   providers=state.providers;timeLabel=state.timeLabel||''
   topic=Number.isInteger(state.topic)&&state.topic>=-1&&state.topic<4?state.topic:-1
  }
 }catch{}
 // Fresh visitors and browsers without a search cache still see curated links.
 showPosts(false)
 if(location.hash!=='#posts')setPostsFolded(isFolded('posts'))
}
async function startGuide(){
 $('#enter').disabled=true
 try{
  const saved=await records(o=>o.get(sessionId))
  if(saved){
   try{await resume(saved);return}
   catch{await clearSession()}
  }
  const total=await records(o=>o.count())
  mode(total===0)
  if(saved)msg.textContent='自动登录未完成，请重新登录。'
  if(!total){
   const old=oldProfile()
   mail.value=normalize(old.email);nick.value=safeName(old.name)
  }
  $('#enter').disabled=false
 }catch{msg.textContent='请允许此站点使用浏览器存储，再刷新页面。'}
 $('#starting').hidden=true;gate.hidden=false
}
// Keep keyboard submission and the highlighted button aligned with the privacy choice.
function savePreference(){
 const local=form.querySelector('[value=local]'),publish=form.querySelector('[value=release]')
 const share=local.hidden||$('#auto-public').checked
 const primary=share?publish:local,other=share?local:publish
 primary.className='primary';other.className='outline'
 primary.parentNode.prepend(primary)
}
$('#auto-public').onchange=savePreference
const street=publishedStreet()
shared=[street]
startGuide()
})()
