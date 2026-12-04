(function(root){
 let uploads=0;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const links=value=>String(value||'').split(/\s+/).filter(Boolean);
 const path=value=>{try{const u=new URL(value);return u.origin==='https://cubic-connect-api.ba-bd5.workers.dev'&&/^\/evidence\/[a-f0-9-]{36}$/.test(u.pathname)&&!u.search&&!u.hash?u.pathname:null;}catch{return null;}};
 function list(value,editable=false,id=''){
  return links(value).map((link,i)=>`<li>${path(link)?`<button type="button" class="secondary evidence-open" data-evidence-open="${esc(link)}">ไฟล์แนบ ${i+1}</button>`:`<span>หลักฐานเดิม: ${esc(link)}</span>`}${editable?`<button type="button" class="ghost" data-evidence-remove="${id}:${i}" aria-label="นำไฟล์แนบ ${i+1} ออก">นำออก</button>`:''}</li>`).join('');
 }
 function field(id,value,enabled=true){return `<div class="field evidence-field"><label for="${id}">แนบรูป คลิป หรือภาพแชต</label>${enabled?`<input id="${id}" type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,application/pdf" data-evidence-input="${id}" ${uploads?'disabled':''}><p class="muted">แนบได้ไม่เกิน 5 ไฟล์ ไฟล์ละ 10 MB · รูปภาพ, คลิป MP4/MOV/WEBM หรือ PDF</p>`:'<p class="muted">ยังไม่พร้อมรับไฟล์แนบ</p>'}<ul class="evidence-list" data-evidence-list="${id}">${list(value,true,id)}</ul><p class="error" data-evidence-error="${id}" role="alert" hidden></p></div>`;}
 function bindDownloads(container=document){container.querySelectorAll('[data-evidence-open]').forEach(button=>button.onclick=async()=>{
  const p=path(button.dataset.evidenceOpen);if(!p)return;button.disabled=true;
  try{const blob=await root.GlowLogin.request(p,{binary:true});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;const ext={'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','image/heic':'heic','image/heif':'heif','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','application/pdf':'pdf'}[blob.type]||'bin';a.download='หลักฐาน.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(error){root.alert(error.message);}finally{button.disabled=false;}
 });}
 function bind(container,{get,set,target,round,busy=()=>{}}){
  const refresh=id=>{const node=container.querySelector('[data-evidence-list="'+id+'"]');if(node)node.innerHTML=list(get(id),true,id);bindRemove();bindDownloads(container);};
  const bindRemove=()=>container.querySelectorAll('[data-evidence-remove]').forEach(button=>button.onclick=()=>{const [id,index]=button.dataset.evidenceRemove.split(':');set(id,links(get(id)).filter((_,i)=>i!==Number(index)).join('\n'));refresh(id);});
  container.querySelectorAll('[data-evidence-input]').forEach(input=>input.onchange=async()=>{
   const id=input.dataset.evidenceInput,files=[...input.files],error=container.querySelector('[data-evidence-error="'+id+'"]');error.hidden=true;
   if(!files.length)return;
   if(links(get(id)).length+files.length>5||files.some(file=>file.size>10*1024*1024)){error.hidden=false;error.textContent='แนบได้ไม่เกิน 5 ไฟล์ ไฟล์ละไม่เกิน 10 MB';input.value='';return;}
   input.disabled=true;uploads++;busy(true);
   try{for(const file of files){const form=new FormData();form.append('file',file);form.append('target_id',target);form.append('round',round);form.append('dimension',id.slice(-1));const result=await root.GlowLogin.request('/evidence/upload',{method:'POST',form});if(!path(result.url))throw Error('ยังยืนยันไฟล์แนบไม่ได้');set(id,[...links(get(id)),result.url].join('\n'));refresh(id);}}
   catch(err){error.hidden=false;error.textContent=err.message;}
   finally{input.disabled=false;input.value='';uploads--;busy(uploads>0);}
  });bindRemove();bindDownloads(container);
 }
 root.CubicEvidence={field,list,bind,bindDownloads,pending:()=>uploads>0};
})(window);
