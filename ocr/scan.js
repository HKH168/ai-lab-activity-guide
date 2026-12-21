'use strict'
// Local PP-OCRv4: locate text regions, group connected pixels, recognize horizontal lines.
importScripts('ort.wasm.min.js')
ort.env.wasm.numThreads=1
ort.env.wasm.simd=true
ort.env.wasm.wasmPaths=new URL('./',self.location.href).href
ort.env.logLevel='error'
let engine=null
async function init(){
 const opt={executionProviders:['wasm'],graphOptimizationLevel:'all'}
 let completed=0
 async function load(f){
  const response=await fetch(f,{cache:'force-cache'})
  if(!response.ok)throw Error('无法加载 '+f)
  const data=await response.arrayBuffer()
  completed++
  postMessage({status:completed===4?'正在启动识别组件…':'正在加载识别组件（'+completed+'/4）…'})
  return data
 }
 const wasm='ort-wasm-simd.wasm'
 const [det,rec,keys,binary]=await Promise.all(['det.onnx','rec.onnx','keys.txt',wasm].map(load))
 // Fetch the runtime alongside both models, including on a cold cache.
 const url=URL.createObjectURL(new Blob([binary],{type:'application/wasm'}))
 ort.env.wasm.wasmPaths={[wasm]:url}
 let D,R
 try{
  D=await ort.InferenceSession.create(det,opt)
  R=await ort.InferenceSession.create(rec,opt)
 }finally{URL.revokeObjectURL(url)}
 return {D,R,chars:['',...new TextDecoder().decode(keys).replace(/\r/g,'').split('\n'),' ']}
}
function pixels(ctx,w,h,out,n=0,pad=w){
 const src=ctx.getImageData(0,0,w,h).data, size=h*pad
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=(y*w+x)*4,i=n*3*size+y*pad+x
  out[i]=src[k+2]/127.5-1;out[i+size]=src[k+1]/127.5-1;out[i+size*2]=src[k]/127.5-1
 }
}
async function infer(model,input,dims){
 const t=new ort.Tensor('float32',input,dims)
 const value=await model.run({[model.inputNames[0]]:t})
 return value[model.outputNames[0]]
}
function lines(prob,w,h){
 const queue=new Int32Array(w*h),boxes=[]
 for(let i=0;i<w*h;i++){
  if(prob[i]<.28)continue
  let a=i%w,b=Math.floor(i/w),c=a,d=b,p=0,q=1,sum=prob[i]
  queue[0]=i;prob[i]=0
  while(p<q){
   const k=queue[p++],x=k%w,y=Math.floor(k/w)
   a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,y);d=Math.max(d,y)
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const j=k+dy*w+dx
    if(x+dx>=0&&x+dx<w&&prob[j]>=.28){sum+=prob[j];prob[j]=0;queue[q++]=j}
   }
  }
  let dx=c-a+1,dy=d-b+1
  if(q<12||sum/q<.47||dy<3||dx<4||dy>dx*2.1||q<dx*dy*.16)continue
  const extra=Math.min(dx,dy)*.67
  boxes.push({x:Math.max(0,a-extra)/w,y:Math.max(0,b-extra*.94)/h,r:Math.min(w,c+extra+1)/w,b:Math.min(h,d+extra*.94+1)/h,cy:(b+d)/2/h})
 }
 return boxes.sort((a,b)=>a.cy-b.cy).slice(0,75)
}
async function read(bitmap,model,id){
 const {D,R,chars}=model,W=bitmap.width,H=bitmap.height
 const scale=Math.min(1216/Math.max(W,H),1.65)
 const w=Math.max(32,Math.round(W*scale/32)*32),h=Math.max(32,Math.round(H*scale/32)*32)
 const cx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
 cx.drawImage(bitmap,0,0,w,h)
 const f=new Float32Array(w*h*3)
 pixels(cx,w,h,f)
 const y=await infer(D,f,[1,3,h,w])
 const boxes=lines(y.data,w,h)
 for(const box of boxes){
  box.h=box.b-box.y
  box.width=Math.max(24,Math.min(1120,Math.ceil(48*(box.r-box.x)*W/(box.h*H))))
 }
 boxes.sort((a,b)=>a.width-b.width)
 let result=[]
 for(let j=0;j<boxes.length;j+=5){
  const batch=boxes.slice(j,j+5),stride=8*Math.ceil(batch.at(-1).width/8)
  const buf=new Float32Array(3*stride*48*batch.length)
  const cc=new OffscreenCanvas(stride,48).getContext('2d',{willReadFrequently:true})
  batch.forEach((o,n)=>{
   cc.drawImage(bitmap,o.x*W,o.y*H,(o.r-o.x)*W,o.h*H,0,0,o.width,48)
   pixels(cc,o.width,48,buf,n,stride)
  })
  const out=await infer(R,buf,[batch.length,3,48,stride])
  const [n,steps,classes]=out.dims
  const v=out.data
  for(let z=0;z<n;z++){
   let prev=-1,text='',score=0,count=0
   for(let t=0;t<steps;t++){
    const offset=(z*steps+t)*classes
    let best=0
    for(let k=1;k<classes;k++)if(v[offset+k]>v[offset+best])best=k
    if(best&&best!==prev&&chars[best]){text+=chars[best];score+=v[offset+best];count++}
    prev=best
   }
   text=text.trim()
   if(text&&score/count>.56)result.push({...batch[z],text,score:score/count})
  }
  postMessage({id,progress:Math.min(100,Math.round((j+batch.length)*100/boxes.length))})
 }
 return result.sort((a,b)=>Math.abs(a.cy-b.cy)<Math.min(a.h,b.h)*.32?a.x-b.x:a.cy-b.cy)
}
let work=Promise.resolve()
onmessage=({data:{id,blob,warm}})=>{
 if(warm){
  if(!engine){engine=init();engine.catch(()=>{engine=null})}
  return
 }
 work=work.then(async()=>{
  let bitmap
  try{
   if(!engine)engine=init()
   const model=await engine
   postMessage({id,progress:0})
   bitmap=await createImageBitmap(blob)
   const rows=await read(bitmap,model,id)
   postMessage({id,rows,width:bitmap.width,height:bitmap.height})
  }catch(error){engine=null;postMessage({id,error:String(error)})}finally{bitmap?.close()}
 })
}

