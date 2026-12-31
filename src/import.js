let pdfLib
async function pdfLines(data){
 if(!pdfLib){
 const urls=libs.map(x=>URL.createObjectURL(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))],{type:'text/javascript'})))
 pdfLib=await import(urls[0])
 pdfLib.GlobalWorkerOptions.workerSrc=urls[1]
 }
 const task=pdfLib.getDocument({data,isEvalSupported:false}),lines=[]
 try{
 const pdf=await task.promise
 for(let i=1;i<=pdf.numPages;i++){
 const page=await pdf.getPage(i),content=await page.getTextContent()
 const rows=[]
 for(const item of content.items){
 if(!item.str?.trim())continue
 const [x,y]=item.transform.slice(4)
 let row=rows.find(r=>Math.abs(r.y-y)<3)
 if(!row){row={y,items:[]};rows.push(row)}
 row.items.push({x,end:x+item.width,t:item.str.trim()})
 }
 for(const row of rows.sort((a,b)=>b.y-a.y)){
 let end=0,line=''
 for(const item of row.items.sort((a,b)=>a.x-b.x)){
 line+=(line?(item.x-end>19?' | ':item.x-end>0.6?' ':''):'')+item.t
 end=item.end
 }
 lines.push(line)
 }
 }
 return lines
 }finally{await task.destroy()}
}
function docLines(data){
 const file='word/document.xml',xml=fflate.unzipSync(new Uint8Array(data),{filter:f=>f.name===file&&f.originalSize<16000000})[file]
 if(!xml)throw Error('Missing document')
 const doc=new DOMParser().parseFromString(fflate.strFromU8(xml),'application/xml')
 const tags=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name))
 return tags(doc,'p').flatMap(p=>{
 const style=tags(p,'pStyle')[0]?.getAttribute('w:val')||''
 const prefix=/^heading1$/i.test(style)?'# ':tags(p,'numPr').length||/bullet/i.test(style)?'- ':''
 return (prefix+tags(p,'*').map(n=>n.localName==='t'?n.textContent:n.localName==='tab'?' | ':n.localName==='br'?'\n':'').join('')).split('\n')
 })
}
const heading=/^(?:(?:professional|technical|relevant|work|research|engineering|additional|industry|leadership|volunteer|selected|other|project|employment|academic|core|key|related) )*(?:experience[s]?|skills(?: and interests)?|education|projects|leadership|activities|certifications|summary|profile|interests|awards|honors|publications|objective|coursework|employment|qualifications|training|involvement|volunteering|achievements|work history|community service|competencies)$/i
function formatLines(raw){
 const lines=raw.map(x=>x.replace(/\s+/g,' ').trim().replace(/^[•●▪◦■➢\uf0b7–-]\s*\|?\s*/,'- ')).filter(Boolean)
 const out=[]
 let section='',bullet=false
 for(let i=0;i<lines.length;i++){
 const l=lines[i],title=l.replace(/^# /,'').replace(/:$/,'')
 if(/^# /.test(l)||heading.test(title)||(i>0&&/^[A-Z][A-Z &/–-]{4,56}$/.test(l)&&!l.includes('|'))){
 section=title;out.push('# '+title);bullet=false
 }else if(!section){
 if(!i)out.push('# Contact')
 out.push(l)
 }else if(l.startsWith('- ')){out.push(l);bullet=true}
 else if(bullet&&!l.includes('|')&&!l.startsWith('>')&&!(lines[i+2]?.startsWith('- ')&&!lines[i+1]?.startsWith('- ')&&/^[A-Z]/.test(l)&&l.length<55)){
 out[out.length-1]+=' '+l
 }else{out.push(l);bullet=false}
 }
 return out.join('\n')
}
function parseReview(text){
 const sections=[]
 let s,r
 for(const line of text.split('\n').map(l=>l.trim()).filter(Boolean)){
 if(line.startsWith('#')||!s){
 const name=line.startsWith('#')?line.slice(1).trim():'Imported'
 s={name:name||'Imported',type:/^contact$/i.test(name)?'contact':/education/i.test(name)?'edu':/skills|competencies/i.test(name)?'skills':'job',rows:[]}
 sections.push(s);r=null
 if(line.startsWith('#'))continue
 }
 const parts=line.split(/\s*\|\s*/)
 if(s.type==='contact'){
 if(!r){r={v:[parts.shift(),'','',''],b:[]};s.rows.push(r)}
 for(const p of parts.filter(Boolean)){const k=p.includes('@')?1:p.replace(/\D/g,'').length>=7?2:3;r.v[k]=[r.v[k],p].filter(Boolean).join(' | ')}
 }else if(s.type==='skills'){
 const m=line.match(/^([^:]+):\s*(.*)$/)
 if(m||!r){r={v:m?m.slice(1):[s.name,line],b:[]};s.rows.push(r)}
 else r.v[1]+=' '+line
 }else if(/^[-•] /.test(line)&&r){r.b.push({t:line.slice(2).trim()})}
 else if(!r||r.b.length||line.startsWith('>')){
 if(/product design/i.test(s.name)&&parts.length===2&&!/\d{4}/.test(parts[1]))parts.splice(0,2,parts.join(' | '))
 r={v:[parts[0].replace(/^>\s*/,''),'','',parts.slice(1).join(' | ')],b:[]};if(s.type==='edu')r.v.push('')
 s.rows.push(r)
 }else{
 r.v[1]=[r.v[1],parts[0]].filter(Boolean).join(' ')
 if(s.type==='edu'){
 const m=parts[1]?.match(/^GPA:? (.+)$/i)||parts[1]?.match(/^([0-9./]+) GPA$/i)
 if(m){r.v[4]=m[1];parts.splice(1,1)}
 }
 r.v[2]=[r.v[2],...parts.slice(1)].filter(Boolean).join(' ')
 }
 }
 return sections.filter(s=>s.rows.length)
}
function mergeImport(name,sections){
 const beforeImport=state.count,used=new Set(),norm=t=>t.toLowerCase().replace(/\s+/g,' ').trim()
 function take(arr,item,match){
 let found=arr.find(match)
 if(!found){found={...item,id:++state.count};arr.push(found)}
 used.add(found.id);return found
 }
 for(const s of sections){
 const section=take(state.sections,{...s,rows:[]},o=>o.type===s.type&&norm(o.name).replace(/^work experience$/,'experience')===norm(s.name).replace(/^work experience$/,'experience'))
 for(const r of s.rows){
 const row=take(section.rows,{v:r.v,b:[]},o=>norm(o.v.join('|'))===norm(r.v.join('|')))
 for(const b of r.b)take(row.b,b,o=>norm(o.t)===norm(b.t))
 }}
 const ids=state.sections.flatMap(s=>[s.id,...s.rows.flatMap(r=>[r.id,...r.b.map(b=>b.id)])])
 for(const v of state.versions) v.hidden.push(...ids.filter(i=>i>beforeImport))
 const base=name
 let i=2
 while(state.versions.some(v=>v.name===name))name=base+' ('+(i++)+')'
 state.versions.push({name,vintage:true,order:[...used],hidden:ids.filter(i=>!used.has(i))})
 state.current=state.versions.length-1;search.value='';openSet=new Set(used)
}
const upload=$('#upload')
document.addEventListener('click',e=>{if(e.target.closest('[data-a=import]')){upload.value='';upload.click()}})
upload.onchange=async()=>{
 const file=upload.files[0];if(!file)return
 dialog.innerHTML='<p>Reading résumé…</p>';dialog.showModal()
 if(/\.json$/i.test(file.name)){
 try{
 const data=JSON.parse(await file.text())
 const ids=new Set()
 function valid(o){if(!Number.isSafeInteger(o.id)||o.id<1||o.id>data.count||ids.has(o.id))throw Error();ids.add(o.id);return true}
 if(!Number.isSafeInteger(data.count)||!Number.isInteger(data.current)||!data.versions[data.current]||
 !data.versions.every(v=>typeof v.name==='string'&&Array.isArray(v.hidden))||
 !data.sections.every(s=>valid(s)&&typeof s.name==='string'&&Object.hasOwn(fields,s.type)&&s.rows.every(r=>valid(r)&&Array.isArray(r.v)&&r.v.length===fields[s.type].length&&r.v.every(v=>typeof v==='string')&&r.b.every(b=>valid(b)&&typeof b.t==='string'))))throw Error()
 if(confirm('Replace the current library and versions with this backup?')){change(()=>{state=data});selectVersion(data.current)}
 }catch{alert('This file is not a valid Resumate backup.')}
 dialog.close();return
 }
 let lines=[]
 try{const data=await file.arrayBuffer();lines=/\.docx$/i.test(file.name)?docLines(data):await pdfLines(data)}catch(err){console.warn(err)}
 if(!dialog.open)return
 dialog.close()
 modal('Review import',field('New résumé name',file.name.replace(/\.[^.]+$/,''))+
 '<p>'+(lines.length?'Check the extracted text.':'No readable text found. Use a text PDF or DOCX, or paste your résumé below.')+' Start sections with <b>#</b>, entries with <b>&gt;</b> and bullets with <b>-</b>. Use | for right-aligned details. Put the role below the employer.</p><textarea id="review" name="text" required>'+esc(formatLines(lines))+'</textarea><p>Creates a separate version and adds its contents to your library.</p>',([name,text])=>{
 const sections=parseReview(text.replace(/^– /gm,'- '))
 if(!sections.length)return alert('No entries found.')
 change(()=>mergeImport(name,sections))
 })
 $('footer .primary').textContent='Import résumé'
}
