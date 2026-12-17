function validModal(url){
 return /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.modal\.run$/.test(url)
}
const wan='https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space/gradio_api'
const flux='https://black-forest-labs-flux-1-schnell.hf.space/gradio_api'
async function request(url,options){
 const r=await fetch(url,options)
 if(!r.ok)throw Error('Service returned HTTP '+r.status+' '+(await r.text()).slice(0,130))
 return r
}
async function call(base,name,data,signal){
 const endpoint=base+'/call/'+name
 const {event_id}=await (await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data}),signal})).json()
 if(!event_id)throw Error('No job ID returned')
 const reader=(await request(endpoint+'/'+event_id,{signal})).body.pipeThrough(new TextDecoderStream()).getReader()
 let buf=''
 while(true){
  const {done,value}=await reader.read()
  if(done)throw Error('Queue disconnected')
  buf+=value
  const packets=buf.split(/\r?\n\r?\n/)
  buf=packets.pop()
  for(const packet of packets){
   let d=packet.match(/^data: *(.*)/m)?.[1]
   if(packet.includes('event: error'))throw Error(d&&d!=='null'?d.slice(0,200):'GPU unavailable or free quota reached. Try again later.')
   if(packet.includes('event: complete'))return JSON.parse(d)
  }
 }
}
async function media(file,base,signal){
 if(!file?.url||new URL(file.url).origin!==new URL(base).origin)throw Error('Unexpected media source')
 return (await request(file.url,{signal})).blob()
}
async function shared({image,prompt,negative,seconds,seed,w,h,steps},signal,status){
 if(!image){
  status('Creating first frame · FLUX')
  const [pic]=await call(flux,'infer',[prompt,seed,false,w,h,4],signal)
  image=await media(pic,flux,signal)
 }
 const link=document.getElementById("frameLink")
 if(link.href)URL.revokeObjectURL(link.href)
 link.href=URL.createObjectURL(image);link.download="first-frame."+(image.type.split("/")[1]||"png")
 document.getElementById("backup").hidden=false
 status('Uploading starting frame')
 const form=new FormData()
 form.append('files',image,'start.'+(image.type.split('/')[1]||'png'))
 const [path]=await (await request(wan+'/upload',{method:'POST',body:form,signal})).json()
 status('Waiting for Wan · shared GPU')
 const [movie]=await call(wan,'generate_video',[{path,meta:{_type:'gradio.FileData'}},prompt,steps,negative,seconds,1,1,seed,false],signal)
 status('Fetching video')
 return media(movie.video||movie,wan,signal)
}
async function privateVideo(p,signal,status){
 const base=connectedHost
 if(!validModal(base))throw Error('Invalid Modal server')
 const headers={Authorization:'Bearer '+studioPassword}
 const body=new FormData()
 for(const [k,v] of Object.entries(p))body.append(k,v)
 status('Submitting to Modal')
 const {id}=await (await request(base+'/jobs',{method:'POST',headers,body,signal,redirect:'error'})).json()
 for(;;){
  await new Promise(r=>setTimeout(r,4000))
  const r=await request(base+'/jobs/'+encodeURIComponent(id),{headers,signal,redirect:'error'})
  if(r.status===200)return r.blob()
  status('Modal · queued or rendering')
 }
}
