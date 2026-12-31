let hoverTimer
function expandSection(id){
 for(const s of state.sections)openSet.delete(s.id)
 openSet.add(id)
}
function cancelHover(){clearTimeout(hoverTimer)}
// React to physical movement only. Reflowing the list under a stationary
// pointer must not trigger the next section in turn.
list.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||e.buttons||drag||search.value.trim())return
 const section=e.target.closest('section')
 const id=Number(section?.dataset.section)
 if(!id||openSet.has(id)){cancelHover();return}
 cancelHover()
 const x=e.clientX,y=e.clientY
 hoverTimer=setTimeout(()=>{
  if(drag||dialog.open||!section.isConnected||!section.contains(document.elementFromPoint(x,y)))return
  const oldTop=section.getBoundingClientRect().top
  expandSection(id)
  library()
  const next=list.querySelector('[data-section="'+id+'"]')
  list.scrollTop+=next.getBoundingClientRect().top-oldTop
 },200)
})
for(const event of ['pointerleave','pointerdown','wheel'])list.addEventListener(event,cancelHover)
pages.addEventListener('click',e=>{
 if(e.target.closest('a')||window.getSelection()?.toString())return
 const key=e.target.closest('[data-jump]')?.dataset.jump
 if(!key)return
 const id=Number(key.slice(1))
 const [o,,storedSection]=locate(id)||[]
 if(!o)return
 cancelHover()
 const row=o.t?ownerOf(o):o.v?o:null
 const s=row?state.sections.find(section=>section.rows.includes(row)):storedSection
 search.value=''
 expandSection(s.id)
 if(row)openSet.add(row.id)
 if(o.t)openSet.add('more'+row.id)
 if(innerWidth<=850){
  if(reviewSession)reviewClose()
  if(mobilePreview)$('.mobile').click()
 }
 library()
 const selector=o.t?'[data-bullet="'+id+'"]':row?'[data-row="'+id+'"]':'[data-section="'+id+'"] .head'
 const target=list.querySelector(selector)
 if(target){
  target.scrollIntoView({block:'center',inline:'nearest'})
  target.classList.add('jumpFlash')
 }
})
function suggestionBox(){
 dialog.innerHTML=`<form><div class="flex"><h1>Suggestions</h1><button type="button" data-a="close" aria-label="Close">${icon('x')}</button></div>
 <label>What would you improve?<textarea rows="5" required maxlength="4000" autofocus></textarea></label>
 <p>Save this idea in improvements.rtf on your computer. You can open the file from the File menu.</p><p role="alert"></p>
 <footer><button type="button" data-a="close">Cancel</button><div class="spacer"></div><button class="primary">Add suggestion</button></footer></form>`
 const form=dialog.querySelector('form')
 form.onsubmit=async e=>{
  e.preventDefault()
  const note=form.querySelector('textarea').value.trim()
  if(!note)return
  const submit=form.querySelector('.primary')
  submit.disabled=true
  try{
   await driveAction('suggestion',note)
   if(form.isConnected)dialog.close()
   const toast=document.createElement('div')
   toast.className='notice';toast.setAttribute('role','status')
   toast.textContent='Saved to improvements.rtf'
   document.body.append(toast)
   setTimeout(()=>toast.remove(),2600)
  }catch(err){form.querySelector('[role=alert]').textContent=err.message;submit.disabled=false}
 }
 dialog.showModal()
}
document.addEventListener('dragstart',e=>{
 if(!e.target.closest('.dragPDF'))return
 e.preventDefault()
 if(!window.driveAction)return
 driveAction('dragPDF',version().name).catch(err=>alert(err.message))
})
