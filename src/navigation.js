function expandSection(id){
 for(const s of state.sections)openSet.delete(s.id)
 openSet.add(id)
}
pages.addEventListener('click',e=>{
 if(e.target.closest('a')||window.getSelection()?.toString())return
 const key=e.target.closest('[data-jump]')?.dataset.jump
 if(!key)return
 const id=Number(key.slice(1))
 const [o,,storedSection]=locate(id)||[]
 if(!o)return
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
