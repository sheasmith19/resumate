// Keep bullet text in the shared library. Each version can place it in a different row.
function jobRows(){
 return state.sections.filter(s=>s.type==='job').flatMap(s=>s.rows)
}
function ownerOf(b){
 const rows=jobRows()
 return rows.find(r=>r.id===version().placements?.[b.id])||rows.find(r=>r.b.includes(b))
}
function rowBullets(row){
 if(!version().placements)return row.b
 const rows=jobRows(),targets=new Set(rows.map(r=>r.id))
 return rows.flatMap(r=>r.b.filter(b=>{
  const id=version().placements[b.id]
  return (targets.has(id)?id:r.id)===row.id
 }))
}
function grip(id,label){
 return `<button class="grip" title="${label}" aria-label="${label}" data-grip="${id}"><span></span></button>`
}
function directRow(section){
 let row=section.rows.find(r=>r.direct)
 if(!row){
  row={direct:true,v:['','','',''],b:[]}
  addTo(section.rows,row)
 }
 return row
}
function destinationPicker(sections,selected){
 return '<label>Destination<select name="destination">'+sections.map(s=>{
  const options=[[s.id,'Directly under '+s.name],...ordered(s.rows).filter(r=>!r.direct).map(r=>[r.id,[r.v[0],r.v[3]||r.v[1]].filter(Boolean).join(' · ')])]
  return '<optgroup label="'+esc(s.name)+'">'+options.map(([id,label])=>'<option value="'+id+'" '+(id===selected?'selected':'')+'>'+esc(label)+'</option>').join('')+'</optgroup>'
 }).join('')+'</select></label>'
}
function addSectionBullet(s){
 const recent=[...openSet].reverse().find(id=>s.rows.some(r=>r.id===id&&!r.direct))
 const picker=s.rows.some(r=>!r.direct)?destinationPicker([s],recent||s.id):''
 modal('Add bullet',field('Bullet','',true,true)+picker,([t,target])=>change(()=>{
  const row=s.rows.find(r=>r.id===Number(target))||directRow(s)
  openSet.add(s.id);openSet.add(row.id)
  addTo(row.b,{t})
 }))
}
function setPosition(items,item,anchor,after){
 const sorted=ordered(items).filter(o=>o!==item)
 const at=anchor?sorted.indexOf(anchor)+(after?1:0):sorted.length
 sorted.splice(at,0,item)
 const ids=sorted.map(o=>o.id)
 version().order=[...(version().order||[]).filter(id=>!ids.includes(id)),...ids]
}
function moveBullet(b,target,anchor,after){
 const [to,,s]=locate(target)
 const from=ownerOf(b),restore=!visibleLibrary().has(b.id)
 if(!to||s.type!=='job'||anchor===b)return
 change(()=>{
  const row=to.rows?directRow(s):to
  const v=version()
  if(row!==from){
   v.placements={...v.placements,[b.id]:row.id}
   if(on(b))includeParents(b)
  }
  if(restore){v.hidden=v.hidden.filter(id=>id!==b.id);includeParents(b)}
  setPosition(rowBullets(row),b,anchor,after)
  openSet.add(s.id);openSet.add(row.id)
  if(!on(b))openSet.add('more'+row.id)
  search.value=''
 })
 list.querySelector('[data-bullet="'+b.id+'"]')?.scrollIntoView({block:'nearest'})
}
function chooseMove(id){
 const [o]=locate(id)
 if(!o.t)return edit(id)
 const row=ownerOf(o)
 const current=row.direct?state.sections.find(s=>s.rows.includes(row)).id:row.id
 modal('Move bullet','<p>'+esc(o.t)+'</p>'+destinationPicker(ordered(state.sections).filter(s=>s.type==='job'),current),([target])=>{
  if(Number(target)!==current)moveBullet(o,Number(target))
 })
}
let drag=null
function dropTarget(x,y){
 const el=document.elementFromPoint(x,y)
 if(!el||!list.contains(el))return
 const {item,arr}=drag
 const section=el.closest('section')
 if(!section)return
 const [s]=locate(+section.dataset.section)
 let node,anchor,target
 if(item.t){
  if(s.type!=='job')return
  node=el.closest('[data-bullet]')
  if(node){
   anchor=locate(+node.dataset.bullet)[0]
   target=ownerOf(anchor).id
  }else{
   node=el.closest('[data-row],.head,.sectionActions,.directLabel,.bullets')
   if(!node)return
   target=+(node.dataset.row||node.dataset.parent||s.id)
   return {node,target,style:'dropInto'}
  }
 }else if(item.rows){
  node=section.querySelector('.head')
  anchor=s
 }else{
  node=el.closest('[data-row],.directLabel')||el.closest('.bullets')?.previousElementSibling
  if(!node)return
  anchor=locate(+(node.dataset.row||node.dataset.parent))[0]
  if(!arr.includes(anchor))return
 }
 if(!anchor||anchor===item)return
 const rect=node.getBoundingClientRect()
 const after=y>rect.top+rect.height/2
 return {node,target,anchor,after,style:after?'dropAfter':'dropBefore'}
}
function highlightDrop(){
 const d=drag
 if(!d?.ghost)return
 const drop=dropTarget(d.x,d.y)
 if(drop?.node!==d.drop?.node||drop?.style!==d.drop?.style){
  d.drop?.node.classList.remove(d.drop.style)
  if(drop)drop.node.classList.add(drop.style)
 }
 d.drop=drop
 d.ghost.style.left=Math.max(6,Math.min(innerWidth-d.ghost.offsetWidth-6,d.x+14))+'px'
 d.ghost.style.top=Math.min(innerHeight-55,d.y+14)+'px'
}
function dragScroll(){
 if(!drag?.ghost)return
 const bounds=list.getBoundingClientRect(),y=drag.y
 const speed=y<bounds.top+38?-12:y>bounds.bottom-38?12:0
 if(speed&&drag.x>=bounds.left&&drag.x<=bounds.right){
  list.scrollTop+=speed;highlightDrop()
 }
 drag.frame=requestAnimationFrame(dragScroll)
}
list.addEventListener('pointerdown',e=>{
 if(drag||e.button!==0||!e.isPrimary)return
 const handle=e.target.closest('.grip,.copy,.entry,.head>button:first-child')
 if(!handle||e.pointerType==='touch'&&!handle.matches('.grip'))return
 const id=Number(handle.dataset.grip||handle.dataset.a?.split(':')[1])
 if(!id)return
 const [item,arr]=locate(id)
 drag={item,arr,handle,pointer:e.pointerId,x:e.clientX,y:e.clientY}
})
document.addEventListener('pointermove',e=>{
 const d=drag
 if(!d||e.pointerId!==d.pointer)return
 if(!d.ghost){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return
  d.handle.setPointerCapture(e.pointerId)
  d.ghost=document.createElement('div')
  d.ghost.className='dragGhost'
  d.ghost.textContent=d.item.t||d.item.name||d.item.v[0]
  document.body.append(d.ghost)
  d.handle.parentElement.classList.add('dragSource')
  document.body.classList.add('moving')
  d.frame=requestAnimationFrame(dragScroll)
 }
 d.x=e.clientX;d.y=e.clientY
 highlightDrop()
})
function finishDrag(e){
 const d=drag
 if(!d)return
 drag=null
 if(!d.ghost)return
 cancelAnimationFrame(d.frame)
 d.ghost.remove()
 d.drop?.node.classList.remove(d.drop.style)
 d.handle.parentElement.classList.remove('dragSource')
 document.body.classList.remove('moving')
 const cancelClick=ev=>{ev.preventDefault();ev.stopImmediatePropagation()}
 document.addEventListener('click',cancelClick,true)
 setTimeout(()=>document.removeEventListener('click',cancelClick,true),0)
 if(!d.drop||e.type!=='pointerup')return
 const {target,anchor,after}=d.drop
 if(d.item.t)moveBullet(d.item,target,anchor,after)
 else change(()=>setPosition(d.arr,d.item,anchor,after))
}
document.addEventListener('pointerup',finishDrag)
document.addEventListener('pointercancel',finishDrag)
window.addEventListener('blur',finishDrag)
document.addEventListener('keydown',e=>{if(e.key==='Escape')finishDrag(e)})
list.addEventListener('click',e=>{
 const handle=e.target.closest('.grip')
 if(handle)chooseMove(+handle.dataset.grip)
})
