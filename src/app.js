const $=s=>document.querySelector(s), list=$('#list'), dialog=$('dialog'), search=$('input'), pages=$('#pages')
const paths={
closePanel:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M15 4v16 M8 9l3 3-3 3',
note:'M4 4h16v12H9l-5 4z M8 8h8 M8 12h5',
grab:'M5 2h9l5 5v14H5z M14 2v6h5 M8 12h8 M8 16h5',
folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
spark:'M10 3l2.5 7L19 12l-6.5 2.2L10 21l-2.4-6.8L1 12l6.6-2z M19 2v6m-3-3h6 M20 16v5m-2.5-2.5h5',
file:'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6m-6 4h4',
contact:'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2',
edu:'M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v7',
skills:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
job:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0 M12 13v3',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
check:'M5 12l4 4 10-10',plus:'M5 12h14M12 5v14',minus:'M5 12h14',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',
export:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
undo:'M4 10h10a6 6 0 0 1 0 12 M9 5l-5 5 5 5',redo:'M20 10H10a6 6 0 0 0 0 12 M15 5l5 5-5 5',
edit:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
cloud:'M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8 M9 14l2 2 5-5',
fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
eye:'M2 12q10-16 20 0-10 16-20 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
x:'M6 6l12 12M18 6L6 18',more:'M5 12h.1m6.9 0h.1m6.9 0h.1'
}
function icon(n){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(n==='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,i,label,cls='',txt='')=>`<button data-a="${a}" title="${esc(label)}" aria-label="${esc(label)}" class="${cls}">${i?icon(i):''}${txt}</button>`
let count=0,hidden=[]
for(const s of seed){s.id=++count;for(const r of s.rows){r.id=++count;for(const b of r.b){b.id=++count;if(b.off)hidden.push(b.id)}}}
const key='resumate.library.v1'
let state={sections:seed,count,versions:[{name:'My résumé',hidden}],current:0},saved=true
let previous
try{previous=window.driveState}catch{saved=false}
if(previous)state=previous

const version=()=>state.versions[state.current], on=o=>!version().hidden.includes(o.id)
let openSet=new Set(),past=[],future=[],zoom=0,mobilePreview=false
function save(){
 try{
  driveAction('save',JSON.stringify(state)).catch(err=>{saved=false;render();alert('Could not save to this computer. '+err.message)})

  saved=true
 }catch{saved=false}
 render()
}
function change(fn){past.push(JSON.stringify(state));if(past.length>100)past.shift();future=[];fn();save()}
function historyStep(from,to){if(from.length){to.push(JSON.stringify(state));state=JSON.parse(from.pop());save()}}
function includeParents(o){
 const v=version()
 for(const s of state.sections)for(const r of s.rows){
 if(r===o||(o.t&&r===ownerOf(o)))v.hidden=v.hidden.filter(i=>i!==s.id&&(r===o||i!==r.id))
 }
}
function toggle(o){
 const v=version()
 if(on(o))v.hidden.push(o.id)
 else{
 const enable=new Set([o.id])
 function activate(row){
 if(row.defaults&&!rowBullets(row).some(on))for(const b of rowBullets(row))if(row.defaults.includes(b.id))enable.add(b.id)
 }
 if(o.b)activate(o)
 if(o.rows?.length===1&&!o.rows.some(on)){enable.add(o.rows[0].id);activate(o.rows[0])}
 v.hidden=v.hidden.filter(i=>!enable.has(i));includeParents(o)
 }
}
function selectVersion(id){
 state.current=id
 openSet=new Set()
 search.value='';unusedOpen=false
 save();list.scrollTop=0;$('#canvas').scrollTop=0
}
$('#add').innerHTML=icon('plus')+' Add section'
$('#add').dataset.a='add'
$('#search').insertAdjacentHTML('afterbegin',icon('search'))
search.oninput=library
function render(){
 syncReview()
 $('header').innerHTML=`<strong>${logo}Resumate</strong><i></i>
 <button class="name" data-a="versions"><span>${esc(version().name)}</span>${icon('down')}</button>
 <small>${saved?icon('cloud')+' Saved locally':'Storage unavailable'}</small><div class="spacer"></div>
 ${window.driveAction?btn('suggest','note','Suggestions','suggestButton','<span>Suggestions</span>'):''}
 ${btn('undo','undo','Undo')}${btn('redo','redo','Redo')}<i></i>
 ${btn('review','spark','AI Check with ChatGPT · Sends selected content except contact details to Codex','aiButton','AI Check')}
 ${btn('print','export','Export PDF','primary','Export PDF')}`
 $('[data-a=undo]').disabled=!past.length;$('[data-a=redo]').disabled=!future.length
 library();preview()
 $('.aiButton').setAttribute('aria-expanded',String(!!reviewSession))
}
const check=(o,label)=>`<button class="check ${on(o)?'active':''}" role="checkbox" aria-checked="${on(o)}" aria-label="${esc(label)}" data-a="toggle:${o.id}">${on(o)?icon('check'):''}</button>`
const more=o=>btn('edit:'+o.id,'more','Edit or move '+(o.name||o.v?.[0]||'bullet'),'more')
const unit={edu:'school',skills:'skill group',job:'entry'}
function library(){
 const q=search.value.trim().toLowerCase(),match=t=>t.toLowerCase().includes(q)
 const used=visibleLibrary(),active=o=>used.has(o.id)
 const main=ordered(state.sections).filter(active).map(s=>{
 const all=match(s.name),expanded=q||openSet.has(s.id)
 const rows=ordered(s.rows).filter(r=>r.direct||active(r)).map(r=>{
 const show=all||match(r.v.join(' ')), reveal=r.direct||q||openSet.has(r.id)
 const available=(s.type==='job'?rowBullets(r):r.b).filter(active)
 if(r.direct&&!available.length)return ''
 const allBullets=ordered(available).filter(b=>show||match(b.t))
 const folded=!q&&allBullets.length>6&&allBullets.some(on)&&!openSet.has('more'+r.id)
 const bullets=folded?allBullets.filter(on):allBullets
 if(!show&&!allBullets.length)return ''
 const job=s.type==='job',n=available.filter(on).length
 return `${r.direct?`<div class="directLabel" data-parent="${r.id}">Section bullets</div>`:`<div class="row" data-row="${r.id}">${grip(r.id,'Drag to reorder entry')}${check(r,r.v[0])}<button class="entry" data-a="${job?'open':'edit'}:${r.id}"><span><b>${esc(r.v[0])}</b><sub>${esc(version().roles?.[r.id]??r.v[1])}</sub>${job&&r.v[3]?'<sub>'+esc(r.v[3])+'</sub>':s.type==='edu'?'<sub>'+esc(r.v[3])+' · GPA '+esc(r.v[4])+'</sub>':''}</span>${job?'<em>'+n+'/'+available.length+'</em>'+icon(reveal?'down':'right'):''}</button>${more(r)}</div>`}
 ${job&&reveal?`<div class="bullets" data-parent="${r.id}">${bullets.map(b=>`<div class="bullet" data-bullet="${b.id}">${grip(b.id,'Drag or click to move bullet')}${check(b,b.t)}<button class="copy" data-a="toggle:${b.id}">${esc(b.t)}</button>${btn('edit:'+b.id,'edit','Edit or move bullet','pencil')}</div>`).join('')}${!q&&allBullets.length>6&&n>0&&n<allBullets.length?btn('more:'+r.id,folded?'right':'down','Other bullets','link alternatives',folded?'Show '+(allBullets.length-n)+' more bullets':'Hide other bullets'):''}</div>`:''}`
 }).join('')
 if(!all&&!rows)return ''
 return `<section data-section="${s.id}"><div class="head"><button data-a="open:${s.id}">${icon(s.type)}<b>${esc(s.name)}</b>${icon(expanded?'down':'right')}</button>${grip(s.id,'Drag to reorder section')}${more(s)}<button class="switch" role="switch" aria-checked="${on(s)}" aria-label="Include ${esc(s.name)}" data-a="toggle:${s.id}"></button></div>
 ${expanded?rows+'<div class="sectionActions">'+(s.type==='job'?btn('direct:'+s.id,'plus','Add bullet to '+s.name,'link','Add bullet'):'')+((unit[s.type]||!s.rows.length)?btn('row:'+s.id,'plus','Add '+(unit[s.type]||'contact'),'link new','Add '+(unit[s.type]||'contact')):'')+'</div>':''}</section>`
 }).join('')
 list.innerHTML=(main+unusedFolder(used,q))||'<p>No matches. Try another search.</p>'
}
function preview(){
 if(!$('article').clientWidth)return
 const vintage=!!version().vintage
 pages.classList.toggle('vintage',vintage)
 pages.style.transform='none'
 const blocks=[],multi=version().pageMode==="multi",breaks=new Set(multi?version().pageBreaks:[])
 for(const s of ordered(state.sections).filter(on)){
 let first=true
 for(const r of ordered(s.rows).filter(on)){
 if(r.direct&&!rowBullets(r).some(on))continue
 const [a,baseText,c,d,e]=r.v.map(esc)
 const b=s.type==='contact'?baseText:'<span data-field="r'+r.id+'">'+esc(version().roles?.[r.id]??r.v[1])+'</span>'
 const link=r.url&&/^https:\/\//i.test(r.url)?'<a target="_blank" rel="noopener" href="'+esc(r.url)+'">':''
 const title=link?link+a.split(' | ')[0]+'</a>'+(a.includes(' | ')?'<span class="subtitle"> | '+a.split(' | ').slice(1).join(' | ')+'</span>':''):a
 let html=first&&s.type!=='contact'?'<h3 data-jump="s'+s.id+'">'+esc(vintage&&s.name==='Experience'?'Work Experience':s.name)+'</h3>':''
 const newPage=first&&breaks.has(s.id)
 first=false
 if(s.type==='contact')html+='<h2>'+a+'</h2><center>'+[b,c,d].filter(Boolean).join(' | ')+(link?link+'portfolio</a>':'')+'</center>'
 else if(s.type==='skills')html+='<span class="category">'+a+':</span> '+b
 else if(!r.direct)html+='<div class="pair"><b>'+title+'</b><span>'+d+'</span></div><div class="pair"><u><span>'+b+'</span>'+(e?(vintage?' | '+e+' GPA':' | GPA: '+e):'')+'</u><span>'+c+'</span></div>'
 const bullets=ordered(s.type==='job'?rowBullets(r):r.b).filter(on).map(x=>'<div class="point" data-jump="b'+x.id+'"><span data-field="b'+x.id+'">'+esc(x.t)+'</span></div>')
 blocks.push('<div '+(newPage?'data-break ':'')+'data-jump="r'+r.id+'" class="'+s.type+'">'+html+(bullets.shift()||'')+'</div>',...bullets)
 }}
 pages.innerHTML='<div class="paper"><div>'+blocks.join('')+'</div></div>'
 let paper=pages.firstChild
 const fits=()=>paper.firstChild.getBoundingClientRect().height<=paper.clientHeight-parseFloat(getComputedStyle(paper).paddingTop)-parseFloat(getComputedStyle(paper).paddingBottom)
 let lo=multi?16:13.34,hi=16.01
 for(let i=0;!multi&&i<10;i++){
 let mid=(lo+hi)/2;pages.style.fontSize=mid+'px'
 if(fits())lo=mid;else hi=mid
 }
 pages.style.fontSize=lo+'px'
 if(breaks.size||!fits()){
 paper.firstChild.innerHTML=''
 const next=()=>{paper=paper.cloneNode(false);paper.append(document.createElement('div'));pages.append(paper)}
 for(const html of blocks){
 paper.firstChild.insertAdjacentHTML('beforeend',html)
 let el=paper.firstChild.lastChild
 if(el.previousSibling&&(el.hasAttribute("data-break")||!fits())){next();paper.firstChild.append(el)}
 if(!fits()){
 const jump=el.dataset.jump,original=el.innerText,cls=el.className==='point'?'point':''
 el.className=cls;el.textContent=''
 for(const word of original.split(/(\s+)/)){
 el.append(word)
 if(!fits()){el.lastChild.remove();next();el=document.createElement('div');if(jump)el.dataset.jump=jump;paper.firstChild.append(el);el.textContent=word}
 }
 }
 }}
 scale()
 if(reviewSession)displayReview()
}
function scale(){
 const w=$('#canvas').clientWidth||window.innerWidth,k=zoom||Math.min(1,(w-(w<600?24:92))/816)
 pages.style.transform='scale('+Math.max(.1,k)+')'
 $('#frame').style.cssText='width:'+816*k+'px;height:'+pages.offsetHeight*k+'px'
 const n=pages.children.length
 $('#bar').innerHTML=`<b>Preview</b><button class="badge" data-a="pagination" title="Page layout and section breaks">${n===1?'1 page':n+' pages'}${icon('down')}</button><select id="layout"  aria-label="Résumé style"><option>Times</option><option ${version().vintage?'selected':''}>Garamond</option></select><div class="spacer"></div>${window.driveAction?btn('dragpdf','grab','Drag the current PDF onto a file upload field','dragPDF','Drag PDF'):''}${btn('minus','minus','Zoom out')}<span>${Math.round(k*100)}%</span>${btn('plus','plus','Zoom in')}<i></i>${btn('fit','fit','Fit width')}`
 if($('.dragPDF'))$('.dragPDF').draggable=!!window.accountAction
}
document.onchange=e=>{if(e.target.id==='layout')change(()=>version().vintage=!!e.target.selectedIndex)}
document.fonts.onloadingdone=preview
window.onresize=preview
const fields={contact:['Full name','Email','Phone','Location'],edu:['School','Degree','Location','Graduation','GPA'],skills:['Category','Skills'],job:['Organization or project','Role','Location','Dates']}
function modal(title,content,submit,extra=''){
 dialog.innerHTML=`<form><div class="flex"><h1>${title}</h1><button type="button" data-a="close" aria-label="Close">${icon('x')}</button></div>${content}<footer>${extra}<div class="spacer"></div><button class="primary">Save</button></footer></form>`
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();let data=[...new FormData(e.target).values()].map(x=>x.trim());if(!data[0])return;dialog.close();submit(data)}
 dialog.showModal()
}
const field=(label,v='',required=true,long=false)=>`<label>${label}${long?'<textarea rows="5"':'<input value="'+esc(v)+'"'} name="v" ${required?'required':''}>${long?esc(v)+'</textarea>':''}</label>`
function locate(id){
 for(const s of state.sections){
 if(id===s.id)return [s,state.sections,s]
 for(const r of s.rows){
 if(id===r.id)return [r,s.rows,s]
 for(const b of r.b)if(id===b.id)return [b,r.b,s]
 }}
}
function edit(id){
 const [o,arr,s]=locate(id),j=ordered(o.t?rowBullets(ownerOf(o)):arr).indexOf(o)
 modal('Edit '+(o.name?'section':o.v?'entry':'bullet'),(o.name?field('Section name',o.name):o.v?fields[s.type].map((f,i)=>field(f,i===1?(version().roles?.[o.id]??o.v[i]):o.v[i],!i,s.type==='skills'&&i===1)).join('')+(['job','contact'].includes(s.type)?field('Link (https://)',o.url||'',false):''):field('Bullet',o.t,true,true))+'<p>Library edits apply to all versions.</p>',v=>change(()=>{if(o.name)o.name=v[0];else if(o.v){if(v.length>fields[s.type].length)o.url=v.pop().trim()||undefined;if(version().roles?.[o.id]){version().roles[o.id]=v[1];v[1]=o.v[1]}o.v=v}else o.t=v[0]}),
 `<button type="button" data-a="delete:${id}" class="danger">Delete</button>${j?'<button type="button" data-a="up:'+id+'">↑ Up</button>':''}${j<(o.t?rowBullets(ownerOf(o)):arr).length-1?'<button type="button" data-a="down:'+id+'">↓ Down</button>':''}`)
}
function addTo(arr,o){
 o.id=++state.count;arr.push(o);includeParents(o);openSet.add(o.id);search.value=''
 state.versions.forEach(v=>{if(v!==version())v.hidden.push(o.id)})
}
function versions(){
 modal('Résumés',state.versions.map((v,i)=>btn('select:'+i,i===state.current?'check':'file','Open '+v.name,'version',esc(v.name))).join('')+field('Current résumé name',version().name)+'<p>Duplicate to keep a separate selection of sections and bullets. Text is shared. Order and layout are saved per version.</p>',v=>change(()=>version().name=v[0]),'<button type="button" data-a="backup">Back up library</button><button type="button" class="outline" data-a="duplicate">Duplicate</button>')
}
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-a]')?.dataset.a
 if(!action)return
 e.preventDefault()
 const [a,x]=action.split(':'),id=Number(x),[o,arr,s]=locate(id)||[]
 if(dialog.open)dialog.close()
 switch(a){
 case 'unused':unusedOpen=!unusedOpen;library();break
 case 'reuse':reuseItem(o,s);break
 case 'more':{const k='more'+id;openSet.has(k)?openSet.delete(k):openSet.add(k);library();break}
 case 'open':if(openSet.has(id))openSet.delete(id);else if(o.rows)expandSection(id);else openSet.add(id);library();break
 case 'toggle':if(o.t)openSet.add('more'+ownerOf(o).id);change(()=>toggle(o));break
 case 'edit':edit(id);break
 case 'delete':if(confirm('Delete from the library and every version?'))change(()=>arr.splice(arr.indexOf(o),1));break
 case 'up':case 'down':change(()=>{moveItem(o.t?rowBullets(ownerOf(o)):arr,o,a==='up'?-1:1)});break
 case 'add':modal('Add section',field('Section name')+'<label>Layout<select name="type"><option value="job">Bullets and optional entries</option><option value="skills">Skill groups</option><option value="edu">Education</option><option value="contact">Contact</option></select></label>',([name,type])=>{change(()=>addTo(state.sections,{name,type,rows:[]}));list.querySelector('[data-section="'+state.count+'"]')?.scrollIntoView({block:'nearest'})});break
 case 'direct':addSectionBullet(s);break
 case 'row':addRow(o);break
 case 'undo':historyStep(past,future);break
 case 'redo':historyStep(future,past);break
 case 'versions':versions();break
 case 'backup':{
 if(window.driveAction){driveAction('backup',JSON.stringify(state)).catch(alert);break}
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}))
 link.download='Resumate-library.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);break
 }
 case 'select':selectVersion(id);break
 case 'duplicate':modal('Duplicate résumé',field('New résumé name',version().name+' copy'),([name])=>change(()=>{state.versions.push({...structuredClone(version()),name,review:undefined,reviewKey:undefined});state.current=state.versions.length-1}));break
 case 'fit':zoom=0;scale();break
 case 'minus':case 'plus':zoom=Math.min(1.6,Math.max(.3,parseFloat(pages.style.transform.slice(6))+(a==='plus'?.1:-.1)));scale();break
 case 'mobile':document.body.classList.toggle('preview');mobilePreview=!mobilePreview;e.target.closest('button').textContent=mobilePreview?'Library':'Preview';preview();break
 case 'review':reviewSession?reviewClose():openReview();break
 case 'pagination':pageLayout();break
 case 'suggest':suggestionBox();break
 case 'print':if(window.driveAction){document.fonts.ready.then(()=>driveAction('pdf',version().name)).catch(alert);break}document.body.classList.add('printing');preview();document.title=version().name;document.fonts.ready.then(()=>{preview();window.print();document.title='Resumate — Résumé editor';document.body.classList.remove('printing')})
 }
})
function addRow(s){modal('Add '+(unit[s.type]||'contact'),fields[s.type].map((f,i)=>field(f,'',!i,s.type==='skills'&&i===1)).join(''),v=>change(()=>{openSet.add(s.id);addTo(s.rows,{v,b:[]})}))}
document.body.insertAdjacentHTML('beforeend',btn('mobile','','Switch view','mobile','Preview'))
document.onkeydown=e=>{if(e.target.matches('input,textarea,select'))return;if(!dialog.open&&e.target!==search&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyStep(...(e.shiftKey?[future,past]:[past,future]))}}

function pageLayout(){
 const v=version(),multi=v.pageMode==='multi',previous=v.pageBreaks||[]
 const sections=ordered(state.sections).filter(s=>on(s)&&s.rows.some(r=>on(r)&&(!r.direct||rowBullets(r).some(on)))).slice(1)
 const choices=sections.map(s=>'<label><input type="checkbox" name="break" value="'+s.id+'" '+(previous.includes(s.id)?'checked':'')+'>'+esc(s.name)+'</label>').join('')
 modal('Page layout',`<label>Pagination<select id="pageMode" name="mode">
 <option value="auto">Fit to one page when possible</option>
 <option value="multi" ${multi?'selected':''}>Multi-page</option></select></label>
 <p id="pageHint"></p><div id="pageBreaks">${choices?'<b>Start on a new page</b>'+choices:''}</div>`,
 ([mode,...ids])=>change(()=>{
  v.pageMode=mode
  v.pageBreaks=previous.filter(id=>!sections.some(s=>s.id===id)).concat(ids.map(Number))
 }))
 const mode=$('#pageMode')
 mode.onchange=()=>{
  $('#pageBreaks').hidden=mode.value!=='multi'
  $('#pageHint').textContent=mode.value==='multi'?'Keep 12 pt body text and add pages as needed. Choose any sections that should start on a fresh page.':'Reduce the body text to 10 pt if needed, then add pages for any remaining content.'
 }
 mode.onchange()
}
