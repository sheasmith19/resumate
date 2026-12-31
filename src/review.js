let reviewSession=null
const panel=document.createElement('div'), tip=document.createElement('div')
panel.id='reviewPanel';tip.id='reviewTip';tip.hidden=true
$('main').append(panel);document.body.append(tip)
function reviewFields(){
 const fields=[]
 for(const s of ordered(state.sections).filter(on)){
  if(s.type==='contact')continue
  for(const r of ordered(s.rows).filter(on)){
   const context=s.name+' · '+r.v[0]
   if(r.v[1])fields.push({id:'r'+r.id,text:version().roles?.[r.id]??r.v[1],context})
   for(const b of ordered(s.type==='job'?rowBullets(r):r.b).filter(on))fields.push({id:'b'+b.id,text:b.t,context})
  }
 }
 return fields
}
const pending=new Map(),failures=new Map(),latest=new Map()
let configuring=false
function reviewKey(){
 return version().reviewKey??=newReviewID()
}
function syncReview(){
 const v=version()
 if(v.reviewKey&&latest.has(v.reviewKey)&&latest.get(v.reviewKey).id!==v.review?.id)
  v.review=structuredClone(latest.get(v.reviewKey))
 if(!reviewSession)return
 const id=reviewKey()
 if(reviewSession.owner!==id)configuring=false
 reviewSession={owner:id}
 tip.hidden=true
}
function openReview(){
 reviewSession={owner:reviewKey()}
 document.body.classList.add('reviewing')
 render()
 revealSuggestion()
}
function reviewClose(){
 reviewSession=null;configuring=false
 tip.hidden=true
 document.body.classList.remove('reviewing')
 panel.replaceChildren()
 render()
}
function applicable(edit){
 return reviewFields().some(f=>f.id===edit.field&&f.text===edit.text)
}
function controls(edit){
 return (applicable(edit)?'':'<p>This line changed or is hidden. Restore it or run a new check.</p>')+'<div class="decisions"><button data-review="ignore" data-id="'+esc(edit.id)+'">Ignore</button><button class="primary" '+(applicable(edit)?'':'disabled')+' data-review="approve"  data-id="'+esc(edit.id)+'">'+icon('check')+' Approve</button></div>'
}
const strengths=[
 ['Grammar only','Correct spelling, grammar and punctuation. Keep the wording and structure.'],
 ['Light polish','Fix errors and tighten a few words or phrases while keeping your voice.'],
 ['Clarity','Simplify awkward phrases and rework clauses where needed.'],
 ['Strong edit','Strengthen verbs, cut repetition and bring results forward.'],
 ['Full rework','Allow whole bullets to be rewritten while preserving facts and technical meaning.']
]
let intensity=1
const guidanceByVersion=new WeakMap()
function reviewHeader(){
 return `<div class="flex"><h1>AI Check</h1><button type="button" data-review="done" aria-label="Close side panel" title="Close the panel and keep your suggestions">${icon('closePanel')}</button></div>`
}
function reviewSettings(){
 const owner=version()
 if(panel.querySelector('#checkSettings')?.dataset.key===reviewKey())return
 panel.innerHTML=`<form id="checkSettings" data-key="${esc(reviewKey())}">
 ${reviewHeader()}
 <div class="flex"><label for="strength">Editing intensity</label><output for="strength"></output></div>
 <input id="strength" type="range" min="0" max="4" step="1" value="${intensity}">
 <div class="flex endpoints"><span>Grammar only</span><span>Full rework</span></div>
 <p id="levelHelp"></p>
 <label>Guidance <span>(optional)</span><textarea maxlength="1500" rows="4" placeholder="Focus on hands-on testing for a robotics role. Keep the engineering terms and my tone."></textarea></label>
 <div id="account"></div><p>Codex will receive this guidance and the active résumé text, excluding the contact section. Suggestions need your approval.</p>
 <footer><button type="button" data-review="back">Cancel</button><div class="spacer"></div><button class="primary">${icon('spark')} Run check</button></footer></form>`
 const slider=$('#strength'),box=panel.querySelector('textarea')
 box.value=guidanceByVersion.get(owner)||''
 slider.oninput=()=>{
  const [label,help]=strengths[slider.value]
  $('#checkSettings output').textContent=label
  $('#levelHelp').textContent=help
  slider.setAttribute('aria-valuetext',label)
 }
 slider.oninput()
 $('#checkSettings').onsubmit=e=>{
  e.preventDefault()
  intensity=Number(slider.value)
  guidanceByVersion.set(owner,box.value)
  configuring=false; reviewStart()
 }
 if(window.accountAction)accountStatus()
}
// Align whole words and punctuation so shared text inside a rewrite stays unmarked.
function difference(original,updated){
 const tokenize=s=>Array.from(s.matchAll(/[\p{L}\p{M}\p{N}]+|[^\s]/gu))
 const a=tokenize(original),b=tokenize(updated)
 const matches=[]
 if(a.length*b.length<=300000){
  const grid=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
   grid[i][j]=a[i][0]===b[j][0]?1+grid[i+1][j+1]:Math.max(grid[i+1][j],grid[i][j+1])
  for(let i=0,j=0;i<a.length&&j<b.length;){
   if(a[i][0]===b[j][0])matches.push([a[i++],b[j++]])
   else if(grid[i+1][j]>=grid[i][j+1])i++
   else j++
  }
 }
 matches.push([{index:original.length,0:''},{index:updated.length,0:''}])
 const parts=[]
 let x=0,y=0
 for(const [left,right] of matches){
  const old=original.slice(x,left.index),add=updated.slice(y,right.index)
  if(old!==add){
   const start=x+old.length-old.trimStart().length
   parts.push({start,end:Math.max(start,x+old.trimEnd().length),old:old.trim(),add:add.trim()})
  }
  x=left.index+left[0].length;y=right.index+right[0].length
 }
 return parts
}
function detail(edit){
 let html='',cursor=0
 for(const p of edit.parts){
  html+=esc(edit.text.slice(cursor,p.start))
  if(p.old)html+='<del>'+esc(p.old)+'</del>'
  if(p.add)html+=(p.old||(/\w$/.test(edit.text.slice(0,p.start))&&/^\w/.test(p.add))?' ':'')+'<ins>'+esc(p.add)+'</ins>'
  if(!p.old&&!p.add)html+='<ins>spacing</ins>'
  if(!p.old&&p.add&&/\w$/.test(p.add)&&/^\w/.test(edit.text.slice(p.end)))html+=' '
  cursor=p.end
 }
 html+=esc(edit.text.slice(cursor))
 return '<div class="reviewContext">'+esc(edit.context)+'</div><div class="rewrite">'+html+'</div><p>'+esc(edit.reason)+'</p>'+controls(edit)
}
function markChanges(el,edits,active){
 const local=edits.filter(e=>e.field===el.dataset.field&&el.textContent===e.text)
 const stamp=local.map(e=>e.id+':'+e.start).join(',')
 if(el.dataset.marks!==stamp){
  el.dataset.marks=stamp
  const text=el.textContent,fragment=document.createDocumentFragment()
  let cursor=0
  for(const edit of local)for(const part of edit.parts){
   fragment.append(text.slice(cursor,part.start))
   const mark=document.createElement('span')
   mark.className='marked'+(part.start===part.end?' insertion':'')
   mark.dataset.edit=edit.id
   mark.tabIndex=0
   mark.setAttribute('role','button')
   mark.setAttribute('aria-label',(part.old||'Insertion')+'. Suggested change: '+(part.add||'Remove')+'. '+edit.reason)
   mark.textContent=text.slice(part.start,part.end)
   fragment.append(mark)
   cursor=part.end
  }
  fragment.append(text.slice(cursor))
  el.replaceChildren(fragment)
 }
 for(const mark of el.querySelectorAll('.marked'))mark.classList.toggle('chosen',mark.dataset.edit===active?.id)
}
function prepareEdits(fields,results){
 const edits=[]
 for(const f of fields){
  const candidates=[]
  for(const e of results){
   if(e?.id!==f.id||typeof e.replacement!=='string'||typeof e.reason!=='string'||!e.reason.trim())continue
   const original=e.original??f.text
   if(typeof original!=='string'||!original||original===e.replacement)continue
   const start=f.text.indexOf(original)
   if(start<0||start!==f.text.lastIndexOf(original))continue
   const end=start+original.length
   if(candidates.some(c=>start<c.end&&end>c.start))continue
   const replacement=f.text.slice(0,start)+e.replacement+f.text.slice(end)
   if(!replacement.trim())continue
   candidates.push({...f,field:f.id,start,end,insert:e.replacement,reason:e.reason})
  }
  for(const e of candidates.sort((a,b)=>a.start-b.start)){
   e.id='edit'+edits.length
   edits.push(rebase(e,e.field,f.text,0))
  }
 }
 return edits
}
function rebase(e,field,text,delta){
 const start=e.start+delta,end=e.end+delta
 const replacement=text.slice(0,start)+e.insert+text.slice(end)
 const parts=difference(text.slice(start,end),e.insert).map(p=>({...p,start:p.start+start,end:p.end+start}))
 return {...e,field,text,start,end,replacement,parts}
}
function displayReview(){
 if(!reviewSession)return
 const id=reviewKey(),session=version().review,loading=pending.has(id),error=failures.get(id)
 if(!loading&&(configuring||(!session&&!error))){
  reviewSettings()
  for(const el of pages.querySelectorAll('[data-field]'))markChanges(el,[],null)
  return
 }
 const {edits=[],approved=0,ignored=0}=session||{}
 const active=edits.find(e=>e.id===session?.selected)||edits[0]
 if(session)session.selected=active?.id
 const last=past.length&&JSON.parse(past.at(-1)).versions[state.current]?.review
 const undo=last?.id===session?.id&&last&&last.edits.length===edits.length+1
 panel.innerHTML=reviewHeader()+
 (loading?'<div role="status" class="checking"><span></span>Checking your résumé…</div><p>You can close this pane while the check runs.</p>':
 (error?'<p role="alert">'+esc(error)+'</p>':'')+
 (session?'<p class="reviewNote">'+esc(strengths[session.level]?.[0]||'Review')+' · Saved with this résumé</p>':'')+
 (active?'<div class="flex reviewNav"><b>'+edits.length+' suggestion'+(edits.length===1?'':'s')+' left</b><button aria-label="Previous suggestion" data-review="prev">‹</button><button aria-label="Next suggestion" data-review="next">›</button></div><div class="reviewCard">'+detail(active)+'</div>':
 session?'<div class="reviewEnd">'+icon('check')+' '+(approved+ignored?'Review complete':'No changes suggested')+'</div>':'')+
 (approved+ignored?'<div class="reviewStats">'+approved+' approved · '+ignored+' ignored '+(undo?'<button data-review="restore">'+icon('undo')+' Undo last</button>':'')+'</div>':'')+
 '<button class="outline newCheck" data-review="new">'+icon('spark')+' New check</button>')
 for(const el of pages.querySelectorAll('[data-field]'))markChanges(el,loading?[]:edits,active)
}
function revealSuggestion(){
 pages.querySelector('.chosen')?.scrollIntoView({block:'center',inline:'nearest'})
}
async function reviewStart(){
 const owner=version(),id=reviewKey(),level=intensity,fields=reviewFields()
 if(pending.has(id))return
 pending.set(id,true);failures.delete(id);displayReview()
 try{
  if(!fields.length)throw Error('Add a role, skill or bullet before starting a review.')
  let result
  const payload=JSON.stringify({fields,level,guidance:guidanceByVersion.get(owner)||""})
  result=await driveAction('review',payload)
  if(result.error)throw Error(result.error)
  if(!Array.isArray(result.edits))throw Error('Unexpected review response. Please retry.')
  const target=state.versions.find(v=>v.reviewKey===id)
  if(target){
   target.review={id:newReviewID(),level,initialCount:state.count,edits:prepareEdits(fields,result.edits),approved:0,ignored:0}
   latest.set(id,structuredClone(target.review))
  }
 }catch(e){
  failures.set(id,e.message)
 }finally{
  pending.delete(id);save()
  if(reviewSession?.owner===id)revealSuggestion()
 }
}
function applyEdit(edit){
 const [o,arr]=locate(Number(edit.field.slice(1)))
 // Reuse this review's private copy for subsequent changes in the same field.
 if(o.id>version().review.initialCount){
  if(o.v)o.v[1]=edit.replacement
  else o.t=edit.replacement
  return edit.field
 }
 const replacement={...o,id:++state.count}
 if(o.v){replacement.v=[...o.v];replacement.v[1]=edit.replacement}
 else replacement.t=edit.replacement
 // Roles can contain shared bullets. A separate per-version value avoids cloning their IDs.
 if(o.v&&o.v.length===4){
  state.count--
  version().roles={...version().roles,[o.id]:edit.replacement}
  return edit.field
 }
 const ids=ordered(o.t?rowBullets(ownerOf(o)):arr).map(x=>x.id===o.id?replacement.id:x.id)
 arr.splice(arr.indexOf(o)+1,0,replacement)
 for(const v of state.versions){
  if(v===version()){
   if(o.t&&v.placements?.[o.id])v.placements={...v.placements,[replacement.id]:v.placements[o.id]}
   v.hidden.push(o.id)
   v.order=[...(v.order||[]).filter(id=>!ids.includes(id)&&id!==o.id),...ids]
  }else v.hidden.push(replacement.id)
 }
 return edit.field[0]+replacement.id
}
function decide(id,approve){
 const session=version().review
 const i=session.edits.findIndex(e=>e.id===id)
 if(i<0)return
 const edit=session.edits[i]
 if(approve&&!applicable(edit))return
 change(()=>{
  session.edits.splice(i,1)
  session.selected=session.edits[Math.min(i,session.edits.length-1)]?.id
  if(approve){
   session.approved++
   const field=applyEdit(edit)
   const delta=edit.replacement.length-edit.text.length
   session.edits=session.edits.map(e=>e.field===edit.field?rebase(e,field,edit.replacement,e.start>=edit.end?delta:0):e)
  }else session.ignored++
 })
 revealSuggestion()
}
function showTip(el){
 const session=version().review
 const edit=session?.edits.find(x=>x.id===el.dataset.edit)
 if(!edit)return
 session.selected=edit.id
 displayReview()
 if(innerWidth<=850)return
 tip.innerHTML=detail(edit)
 tip.hidden=false
 const r=el.getBoundingClientRect(),h=tip.offsetHeight
 tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-12,r.left+15))+'px'
 tip.style.top=Math.max(8,Math.min(innerHeight-h-10,r.bottom+h<innerHeight?r.bottom-1:r.top-h+1))+'px'
}
let hideTip
for(const event of ['mouseover','focusin','click'])pages.addEventListener(event,e=>{
 const el=e.target.closest('.marked')
 if(el){clearTimeout(hideTip);showTip(el)}
})
function dismissSoon(){hideTip=setTimeout(()=>tip.hidden=true,190)}
pages.addEventListener('mouseout',e=>{if(e.target.closest('.marked'))dismissSoon()})
tip.onmouseenter=()=>clearTimeout(hideTip)
tip.onmouseleave=dismissSoon
$('#canvas').addEventListener('scroll',()=>tip.hidden=true)
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-review]')
 if(!button||!reviewSession)return
 const action=button.dataset.review,s=version().review
 tip.hidden=true
 if(action==='done')reviewClose()
 if(action==='new'){configuring=true;displayReview()}
 if(action==='back'){if(!s)reviewClose();else{configuring=false;displayReview()}}
 if(action==='restore')historyStep(past,future)
 if(action==='approve'||action==='ignore')decide(button.dataset.id,action==='approve')
 if(action==='next'||action==='prev'){
  const i=s.edits.findIndex(x=>x.id===s.selected)
  s.selected=s.edits[(i+(action==='next'?1:-1)+s.edits.length)%s.edits.length].id
  displayReview();revealSuggestion()
 }
})
document.addEventListener('keydown',e=>{
 if(!reviewSession||dialog.open)return
 if(e.key==='Escape'){if(!tip.hidden)tip.hidden=true;else reviewClose()}
 if((e.key==='Enter'||e.key===' ')&&e.target.matches('.marked')){e.preventDefault();showTip(e.target);panel.querySelector('.primary')?.focus()}
},true)
function newReviewID(){
 return Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')
}
async function accountStatus(action='status'){
 const area=$('#account'),submit=$('#checkSettings .primary')
 if(!area||!submit)return
 submit.disabled=true
 area.textContent=action==='login'?'Finish signing in with ChatGPT in your browser…':'Checking connection…'
 try{
  const status=await accountAction(action)
  if(!area.isConnected)return
  const connected=status.connected===true
  area.innerHTML=(connected?'<b>ChatGPT connected</b>':'<p>Sign in with your own ChatGPT account to use AI Check. No API key needed.</p>')+
    '<button type="button" class="outline">'+(connected?'Disconnect':'Connect ChatGPT')+'</button>'
  area.querySelector('button').onclick=()=>accountStatus(connected?'logout':'login')
  submit.disabled=!connected
 }catch(err){
  area.innerHTML='<p role="alert">'+esc(err.message)+'</p><button type="button" class="outline">Retry</button>'
  area.querySelector('button').onclick=()=>accountStatus()
 }
}
