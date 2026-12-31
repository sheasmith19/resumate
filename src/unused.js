// A checked bullet under a hidden parent does not appear in that résumé.
// Resolve placements per version, including bullets moved between sections.
function libraryUsage(){
 const used=new Set(),parents=new Map()
 for(const s of state.sections)for(const r of s.rows)parents.set(r.id,s.id)
 for(const v of state.versions){
  const hidden=new Set(v.hidden)
  for(const s of state.sections){
   if(!hidden.has(s.id))used.add(s.id)
   for(const r of s.rows){
    if(!hidden.has(s.id)&&!hidden.has(r.id))used.add(r.id)
    for(const b of r.b){
     const dest=v.placements?.[b.id]
     const row=parents.has(dest)?dest:r.id
     if(!hidden.has(b.id)&&!hidden.has(row)&&!hidden.has(parents.get(row)))used.add(b.id)
    }
   }
  }
 }
 return used
}
// Items can leave Unused immediately, but only a fresh launch can put them in it.
const sessionLibrary=libraryUsage()
const initialCount=state.count
function visibleLibrary(){
 for(const id of libraryUsage())sessionLibrary.add(id)
 return {has:id=>id>initialCount||sessionLibrary.has(id)}
}
let unusedOpen=false
function unusedFolder(used,q){
 let total=0
 const matches=t=>t.toLowerCase().includes(q)
 const add=(o,label)=>btn('reuse:'+o.id,'plus','Use '+label+' in this résumé','reuse','Use')
 const content=ordered(state.sections).map(s=>{
  const whole=!used.has(s.id),sectionMatch=matches(s.name)
  const rows=ordered(s.rows).map(r=>{
   const unusedRow=!r.direct&&!used.has(r.id)
   const hit=sectionMatch||matches(r.v.join(' '))
   const bullets=ordered(s.type==='job'?rowBullets(r):r.b).filter(b=>!used.has(b.id)&&(hit||matches(b.t)))
   if(!bullets.length&&!(unusedRow&&hit))return ''
   total+=bullets.length+Number(unusedRow)
   const label=r.direct?'Section bullets':r.v[0]
   const meta=r.direct?'':r.v[3]||r.v[1]
   return `<div class="unusedGroup"><div class="unusedRow"><div><b>${esc(label)}</b>${meta?'<sub>'+esc(meta)+'</sub>':''}</div>
    ${unusedRow?more(r)+add(r,label):''}</div>
    ${bullets.map(b=>`<div class="bullet" data-bullet="${b.id}">${grip(b.id,'Drag or click to move bullet')}<button class="copy" data-a="reuse:${b.id}">${esc(b.t)}</button>${btn('edit:'+b.id,'edit','Edit bullet','pencil')}${add(b,'bullet')}</div>`).join('')}</div>`
  }).join('')
  if(!rows&&!(whole&&sectionMatch))return ''
  if(whole)total++
  return `<div class="unusedSection"><div class="unusedRow">${icon(s.type)}<b>${esc(s.name)}</b>${whole?more(s)+add(s,s.name):''}</div>${rows}</div>`
 }).join('')
 if(q&&!total)return ''
 const expanded=unusedOpen||!!q
 return `<div id="unused"><button data-a="unused" aria-expanded="${expanded}">${icon('folder')}<b>Unused</b><em>${total}</em>${icon(expanded?'down':'right')}</button>
 ${expanded?`<p>${total?'Unused when Resumate opened. Choose Use to add an item to this résumé.':'Nothing here. Unused items move here when you reopen Resumate.'}</p>${content}`:''}</div>`
}
function reuseItem(o,s){
 const row=o.t?ownerOf(o):o.v?o:null
 if(row)s=state.sections.find(section=>section.rows.includes(row))
 openSet.add(s.id)
 if(row){openSet.add(row.id);openSet.add('more'+row.id)}
 change(()=>{
  if(!on(o))toggle(o)
  else includeParents(o)
 })
 const selector=o.t?'[data-bullet="'+o.id+'"]':row?'[data-row="'+o.id+'"]':'[data-section="'+o.id+'"]'
 list.querySelector(selector)?.scrollIntoView({block:'nearest'})
}
