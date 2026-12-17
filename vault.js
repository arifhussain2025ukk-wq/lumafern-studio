// Optional encrypted local library. No credential sent to the studio server.
let vaultKey
const enc=new TextEncoder()
async function derive(password,salt){
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(key,buffer){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,buffer)
 return {iv,bytes}
}
function unseal(key,{iv,bytes}){
 return crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes)
}
async function protect(clip,key){
 return {id:clip.id,title:await seal(key,enc.encode(clip.prompt)),video:await seal(key,await clip.blob.arrayBuffer())}
}
async function readClip(clip){
 if(!clip.video)return clip
 const prompt=new TextDecoder().decode(await unseal(vaultKey,clip.title))
 const blob=new Blob([await unseal(vaultKey,clip.video)],{type:'video/mp4'})
 return {id:clip.id,prompt,blob}
}
async function vaultInfo(){return data('get',0)}
async function showLogin(){
 const enabled=!!await vaultInfo()
 $('lockTitle').textContent=enabled?'Unlock this library':'Protect this library'
 $('lockNote').textContent=enabled?'Enter your local passphrase to view and save clips.':'Encrypt existing and future clips on this browser. Use 10 or more characters. Lost passphrases cannot be recovered.'
 $('again').hidden=enabled;$('again').required=!enabled
 $('login').showModal()
}
$('lock').onclick=async()=>{
 if(job)return statusLine('Wait for generation to finish before locking.')
 if(vaultKey){location.reload();return}
 await showLogin()
}
$('unlock').onsubmit=async e=>{
 e.preventDefault()
 const info=await vaultInfo()
 const salt=info?.salt||crypto.getRandomValues(new Uint8Array(16))
 if(!info&&$('phrase').value!==$('again').value){$('lockNote').textContent='Passphrases do not match.';return}
 $('unlockButton').disabled=true
 try{
  const key=await derive($('phrase').value,salt)
  if(info)await unseal(key,info.check)
  else{
   const check=await seal(key,enc.encode('lumafern'))
   const records=await Promise.all((await data('getAll')).map(item=>protect(item,key)))
   const tx=(await db).transaction('clips','readwrite')
   const store=tx.objectStore('clips')
   store.add({id:0,salt,check})
   records.forEach(record=>store.put(record))
   await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject})
  }
  vaultKey=key;$('login').close();$('lock').textContent='Lock'
  if(!$('vault').hidden)$('library').click()
 }catch{$('lockNote').textContent=info?'Unable to unlock. Check your passphrase.':'Unable to encrypt. Check storage and close other studio tabs.'}
 finally{$('unlockButton').disabled=false}
}
$('login').onclose=()=>$('unlock').reset()
$('back').onclick=()=>$('login').close()
vaultInfo().then(info=>{if(info&&!vaultKey)$('lock').textContent='Unlock'}).catch(()=>{$('lock').hidden=true})
