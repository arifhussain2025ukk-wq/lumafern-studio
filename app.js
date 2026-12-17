'use strict'
const $=id=>document.getElementById(id)
let isImage=false,job,url,links=[]
const presets=[
 ['Neon rain','A slow tracking shot down a Tokyo alley at night. Rain ripples through reflections of pink neon lights, cinematic 35 mm film.'],
 ['Woodland','Close shot of a red fox turning its head in a mossy forest. Golden light filters through swaying leaves, shallow depth of field.'],
 ['Ocean swell','A translucent turquoise wave curls at sunrise. The camera skims the surface as the crest breaks into sparkling droplets.'],
 ['Desert drive','A vintage orange sports car sweeps around a bend in the dunes, throwing up clouds of dust. Low angle tracking shot, golden hour.']
]
function choose(i){$('promptBox').value=presets[i][1];$('promptBox').focus()}
presets.forEach(([title],i)=>{
 const b=document.createElement('button');b.className='card'
 b.style.setProperty('--bg','url(cards.webp)');b.style.backgroundPosition='center,'+(i%2?'right':'left')+' '+(i>1?'bottom':'top')
 b.style.backgroundSize='cover,200% 200%'
 b.textContent=title+'　↗';b.onclick=()=>choose(i);$('cards').append(b)
})
$('ideas').onclick=()=>choose(Math.floor(Math.random()*4))
const privateLink=new URLSearchParams(location.search).get('private')==='us-east'
const owner=location.hostname.split('.')[0]
const suggestedHost=privateLink?'https://'+owner+'--lumafern-api.us-east.modal.run':''
let connectedHost=localStorage.lfhost||suggestedHost
let studioPassword=''
$('host').value=suggestedHost||connectedHost
$('settings').onclick=()=>$('prefs').showModal()
$('config').onsubmit=async e=>{
 e.preventDefault()
 const endpoint=$('host').value.trim().replace(/\/$/,'')
 const password=$('pass').value
 if(endpoint&&!validModal(endpoint))return alert('Enter your HTTPS modal.run address without a path.')
 const button=e.submitter||$('config').querySelector('button')
 if(endpoint){
  if(!password)return alert('Enter the studio password you chose during deployment.')
  button.disabled=true;button.textContent='Checking connection…'
  try{
   const check=await fetch(endpoint+'/health',{headers:{Authorization:'Bearer '+password},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(60000)})
   if(check.status===401)return alert('Studio password incorrect. Try again.')
   if(!check.ok||(await check.json()).service!=='lumafern')throw Error()
  }catch{return alert('Unable to verify the studio. Check your Modal URL and connection.')}
  finally{button.disabled=false;button.textContent='Save settings'}
 }
 connectedHost=endpoint;studioPassword=endpoint?password:''
 $('pass').value=''
 localStorage.lfhost=endpoint;$('prefs').close();$('model').value=endpoint?'modal':'shared';sync()
 statusLine(endpoint?'Private Modal connected · Select a scene and generate.':'Shared GPU selected.')
}
function sync(){
 $('model').options[1].hidden=!connectedHost
 const local=$('model').value==='modal'
 $('quality').hidden=local
 $('ratio').options[2].disabled=local
 if(local&&$('ratio').value==='1:1')$('ratio').selectedIndex=0
 $('notice').textContent=local?'Private Modal · 720p class · GPU usage billed to your workspace.':'Shared GPU · '+(isImage?'Wan':'FLUX → Wan')+' · Sends prompts and frames to public Spaces. Avoid sensitive content. Free quotas apply.'
 $('upload').hidden=!isImage
 $('sample').hidden=!isImage
 $('file').required=isImage
 $('textMode').classList.toggle('on',!isImage);$('imageMode').classList.toggle('on',isImage)
}
$('textMode').onclick=()=>{isImage=false;sync()}
$('imageMode').onclick=()=>{isImage=true;sync()}
$('model').onchange=sync
$('tune').onclick=()=>{$('advanced').hidden=!$('advanced').hidden}
$('file').onchange=()=>{
 const f=$('file').files[0]
 URL.revokeObjectURL($('thumb').src)
 $('thumb').hidden=!f
 if(f)$('thumb').src=URL.createObjectURL(f)
 $('uLabel').hidden=!!f
}
sync()
async function crop(file,w,h){
 if(file.size>12000000)throw Error('Choose an image under 12 MB.')
 const src=await createImageBitmap(file),c=document.createElement('canvas')
 c.width=w;c.height=h
 const k=Math.max(w/src.width,h/src.height)
 c.getContext('2d').drawImage(src,(w-src.width*k)/2,(h-src.height*k)/2,src.width*k,src.height*k)
 src.close()
 return new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94))
}
const db=new Promise((res,rej)=>{
 const q=indexedDB.open('lumafern',1)
 q.onupgradeneeded=()=>q.result.createObjectStore('clips',{keyPath:'id'})
 q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)
})
async function data(action,arg){
 const store=(await db).transaction('clips','readwrite').objectStore('clips')
 return new Promise((res,rej)=>{const q=store[action](arg);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})
}
function page(library){
 $('create').hidden=library;$('vault').hidden=!library
 $('studio').classList.toggle('on',!library);$('library').classList.toggle('on',library)
}
$('studio').onclick=()=>page(false)
$('library').onclick=async()=>{
 page(true);links.forEach(s=>URL.revokeObjectURL(s));links=[]
 const grid=$('clips');grid.replaceChildren()
 try{
 if(await vaultInfo()&&!vaultKey){grid.textContent='Library locked';return showLogin()}
 const list=(await data('getAll')).filter(c=>c.id)
 if(!list.length)grid.textContent='Your first clip will appear here.'
 for(const item of list.reverse()){
 const clip=await readClip(item)
 const a=document.createElement('article')
 a.innerHTML='<video controls playsinline preload="metadata"></video><p></p><a>Download ↓</a><button>Delete</button>'
 const src=URL.createObjectURL(clip.blob);links.push(src)
 a.querySelector('video').src=src;a.querySelector('p').textContent=clip.prompt
 const link=a.querySelector('a');link.href=src;link.download='Lumafern-'+clip.id+'.mp4'
 a.querySelector('button').onclick=async()=>{if(confirm('Delete this saved video?')){await data('delete',clip.id);a.remove();URL.revokeObjectURL(src)}}
 grid.append(a)
 }
 }catch{grid.textContent='Browser storage unavailable.'}
}
$('dismiss').onclick=()=>{$('player').pause();$('out').hidden=true}
function statusLine(s){$('status').hidden=false;$('status').textContent=s}
$('run').onclick=e=>{if(job){e.preventDefault();job.abort()}}
$('maker').onsubmit=async e=>{
 e.preventDefault()
 if(job)return
 if(await vaultInfo().catch(()=>null)&&!vaultKey)return showLogin()
 if(job)return
 const prompt=$('promptBox').value.trim()
 if(!prompt)return statusLine('Describe your scene first.')
 const privateMode=$('model').value==='modal'
 if(privateMode&&(!connectedHost||!studioPassword))return $('prefs').showModal()
 const [w,h]={'16:9':[1024,576],'9:16':[576,1024],'1:1':[768,768]}[$('ratio').value]
 const p={w,h,prompt,seconds:+$('duration').value,negative:$('neg').value,steps:+$('steps').value,seed:$('seed').value===''?Math.floor(Math.random()*2147483647):+$('seed').value}
 job=new AbortController()
 const timer=setTimeout(()=>job?.abort(),600000)
 $('run').textContent='Stop waiting';$('dismiss').click()
 try{
 $('backup').hidden=true;statusLine('Preparing scene')
 if(isImage)p.image=await crop($('file').files[0],w,h)
 const blob=await (privateMode?privateVideo:shared)(p,job.signal,statusLine)
 if(await blob.slice(4,8).text()!=='ftyp')throw Error('Response was not an MP4.')
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(blob);$('player').src=url;$('download').href=url;$('out').hidden=false
 $('backup').hidden=true;statusLine('Ready · Seed '+p.seed)
 try{const clip={id:Date.now(),prompt,blob};await data('put',await vaultInfo()?await protect(clip,vaultKey):clip)}catch{statusLine('Ready · Storage full or unavailable. Download now.')}
 }catch(err){statusLine(job.signal.aborted?'Stopped waiting. A submitted GPU job may still finish.':'Generation failed · '+err.message+' · Check Settings for provider links.')}
 finally{clearTimeout(timer);job=null;$('run').textContent='Generate　↗'}
}
$('sample').onclick=async()=>{
 try{
 const r=await request('foam.webp',{})
 const files=new DataTransfer()
 files.items.add(new File([await r.blob()],'ocean.webp',{type:'image/webp'}))
 $('file').files=files.files;$('file').onchange()
 $('promptBox').value=presets[2][1]
 }catch{statusLine('Could not load sample. Choose your own image.')}
}

if(connectedHost){
 $('model').value='modal';sync()
 if(privateLink){$('duration').value='2';$('prefs').showModal();$('pass').focus()}
}
