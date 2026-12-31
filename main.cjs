const {app,BrowserWindow,Menu,ipcMain,dialog,shell,nativeImage,session}=require('electron')
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process')
const {pathToFileURL}=require('node:url')
const {LEVELS,PROMPT}=require('./review.json')
const smoke=process.argv.includes('--smoke-test')
if(smoke)app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'resumate-test-')))
const home=app.getPath('userData')
const cli=path.join(app.isPackaged?process.resourcesPath:__dirname,'runtime',process.platform==='win32'?'codex.exe':'codex')
const editor=pathToFileURL(path.join(__dirname,'editor.html')).href
const library=path.join(home,'library.json'),ideas=path.join(home,'improvements.rtf')
let win,busy=false,libraryState=null
function atomic(file,data){
 fs.writeFileSync(file+'.tmp',data,{mode:0o600})
 fs.renameSync(file+'.tmp',file)
}
function idea(text){
 const s=text.trim()
 if(!s||s.length>4000)throw Error('Please enter a suggestion under 4,000 characters.')
 const rtf=fs.existsSync(ideas)?fs.readFileSync(ideas,'latin1'):'{\\rtf1\\ansi\\uc1 Suggestions}'
 const end=rtf.lastIndexOf('}')
 if(end<0||!rtf.startsWith('{\\rtf'))throw Error('Could not read improvements.rtf.')
 const encoded=s.split('').map(c=>c==='\n'?'\\line ':'\\u'+((c.charCodeAt(0)<<16)>>16)+'?').join('')
 atomic(ideas,Buffer.from(rtf.slice(0,end)+'\\par {\\pard\\plain\\uc1\\fs24 \\bullet\\tab '+encoded+'}'+rtf.slice(end),'latin1'))
}
function run(args,cwd,input='',timeout=150000){
 const env={CODEX_HOME:path.join(home,'codex')}
 for(const k of ['HOME','USER','PATH','Path','SystemRoot','WINDIR','TEMP','TMP','APPDATA','LOCALAPPDATA','USERPROFILE','COMSPEC','LANG','TMPDIR'])if(process.env[k])env[k]=process.env[k]
 fs.mkdirSync(env.CODEX_HOME,{recursive:true,mode:0o700})
 return new Promise(resolve=>{
  const child=execFile(cli,args,{cwd,env,windowsHide:true,timeout,maxBuffer:1024*1024},(error,stdout,stderr)=>{
   resolve({success:!error,output:stdout+'\n'+stderr,failed:error?.code==='ENOENT'})
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(input)
 })
}
async function status(){
 const result=await run(['login','status'],home,'',15000)
 if(result.failed)throw Error('The bundled sign-in client is missing. Reinstall Resumate.')
 return {connected:result.success&&/logged in using chatgpt/i.test(result.output)}
}
async function account(action){
 if(action==='status')return status()
 if(action!=='login'&&action!=='logout')throw Error('Unknown account action')
 if(busy)throw Error('Wait for your current request to finish.')
 busy=true
 try{
  const result=await run([action],home,'',240000)
  if(!result.success)throw Error(action==='login'?'Sign-in did not finish. Retry and complete the browser sign-in.':'Unable to disconnect. Try again.')
  return await status()
 }finally{busy=false}
}
const schema={type:'object',additionalProperties:false,required:['edits'],properties:{edits:{type:'array',items:{
 type:'object',additionalProperties:false,required:['id','original','replacement','reason'],properties:Object.fromEntries(['id','original','replacement','reason'].map(k=>[k,{type:'string'}]))}}}}
async function review(value){
 if(busy)return {error:'A request is already running.'}
 const {fields,level,guidance}=JSON.parse(value)
 if(value.length>60000||!Array.isArray(fields)||!Number.isInteger(level)||!LEVELS[level]||typeof guidance!=='string')throw Error('Check the review settings or shorten the draft.')
 busy=true
 let dir
 try{
  if(!(await status()).connected)return {error:'Choose New check and connect ChatGPT.'}
  dir=fs.mkdtempSync(path.join(home,'check-'))
  fs.writeFileSync(path.join(dir,'schema.json'),JSON.stringify(schema))
  const prompt=PROMPT+'Editing intensity: '+LEVELS[level]+'\n'+JSON.stringify({guidance,fields})
  const result=await run(['exec','--ignore-user-config','--skip-git-repo-check','--ephemeral','--sandbox','read-only','--disable','shell_tool','--disable','apps','-c','web_search="disabled"','-c','model_reasoning_effort="low"','--output-schema','schema.json','-o','answer.json','-'],dir,prompt)
  if(!result.success)return {error:/usage limit|quota exceeded/i.test(result.output)?'Codex allowance reached. Try again after it resets.':'Check your internet connection and ChatGPT access, then retry.'}
  return JSON.parse(fs.readFileSync(path.join(dir,'answer.json'),'utf8'))
 }finally{
  busy=false
  if(dir)fs.rmSync(dir,{recursive:true,force:true})
 }
}
function trusted(e){
 return e.sender===win?.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===editor
}
ipcMain.on('load-library',e=>{e.returnValue=trusted(e)?libraryState:null})
ipcMain.handle('account',(e,action)=>{if(!trusted(e))throw Error('Invalid window');return account(action)})
ipcMain.handle('editor',async(e,action,value)=>{
 if(!trusted(e)||typeof value!=='string')throw Error('Invalid editor request')
 if(action==='save'){const next=JSON.parse(value);atomic(library,value);libraryState=next;return true}
 if(action==='suggestion'){idea(value);return true}
 if(action==='review')return review(value)
 if(!['backup','pdf','dragPDF'].includes(action))throw Error('Unknown request')
 const name=value.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,90)||'Resume'
 if(action==='dragPDF'){
  const data=await e.sender.printToPDF({preferCSSPageSize:true,printBackground:true})
  const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'resumate-pdf-'))
  const file=path.join(dir,name+'.pdf')
  fs.writeFileSync(file,data,{mode:0o600})
  e.sender.startDrag({file,icon:nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:48})})
  return true
 }
 const backup=action==='backup'
 const {filePath}=await dialog.showSaveDialog(win,{defaultPath:backup?'Resumate-backup.json':name+'.pdf',filters:[{name:backup?'Library backup':'PDF',extensions:[backup?'json':'pdf']}]})
 if(!filePath)return false
 atomic(filePath,backup?value:await e.sender.printToPDF({preferCSSPageSize:true,printBackground:true}))
 return true
})
function create(){
 win=new BrowserWindow({width:1320,height:880,minWidth:960,minHeight:600,show:!smoke,backgroundColor:'#ffffff',icon:path.join(__dirname,'icon.png'),
 webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true}})
 win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//i.test(url))shell.openExternal(url);return {action:'deny'}})
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.on('closed',()=>win=null)
 win.loadURL(editor)
 if(smoke){
  const timeout=setTimeout(()=>app.exit(2),30000)
  win.webContents.once('did-finish-load',async()=>{
   try{
    const ok=await win.webContents.executeJavaScript(`(async()=>{await document.fonts.ready;return document.querySelectorAll('section').length===4&&document.querySelector('.aiButton')!==null&&!!window.driveAction&&await window.driveAction('save',JSON.stringify(state))})()`)
    if(!ok||!fs.existsSync(library))throw Error('Editor startup failed')
    const sample=await win.webContents.printToPDF({preferCSSPageSize:true})
    const pdfOK=await win.webContents.executeJavaScript(`(async()=>{const lines=await pdfLines(Uint8Array.from(atob('${sample.toString('base64')}'),c=>c.charCodeAt(0)).buffer);return Array.isArray(lines)})()`)
    if(!pdfOK)throw Error('PDF importer failed')
    const info=await run(['--version'],home)
    if(!info.success)throw Error('Bundled client failed')
    console.log('Empty editor, storage, PDF round trip and sign-in executable verified')
    clearTimeout(timeout);app.exit(0)
   }catch(error){console.error(error);app.exit(1)}
  })
 }
}
if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
 app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false))
  try{if(fs.existsSync(library))libraryState=JSON.parse(fs.readFileSync(library,'utf8'))}
  catch{dialog.showErrorBox('Unable to load library','Your data was not overwritten. Check '+library);app.quit();return}
  Menu.setApplicationMenu(Menu.buildFromTemplate([
   ...(process.platform==='darwin'?[{role:'appMenu'}]:[]),
   {label:'File',submenu:[{label:'Open suggestions',click:()=>{if(fs.existsSync(ideas))shell.openPath(ideas);else dialog.showMessageBox({message:'Save a suggestion first.'})}},{label:'Show library folder',click:()=>shell.openPath(home)},{role:'quit'}]},
   {role:'editMenu'},{role:'viewMenu'},{role:'windowMenu'}]))
  create()
  app.on('activate',()=>{if(!win)create()})
 })
 app.on('window-all-closed',()=>app.quit())
}
