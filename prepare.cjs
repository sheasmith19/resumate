const fs=require('node:fs'),path=require('node:path')
const read=p=>fs.readFileSync(p,'utf8')
const encode=p=>fs.readFileSync(p).toString('base64')
const src=name=>read('src/'+name)
const sections=['Contact','Education','Experience','Skills'].map((name,i)=>({name,type:['contact','edu','job','skills'][i],rows:[]}))
const fonts=['Regular','Bold','Italic'].map(n=>'@font-face{font-family:EB;src:url(data:font/ttf;base64,'+encode('fonts/EBGaramond-'+n+'.ttf')+');font-style:'+(n==='Italic'?'italic':'normal')+';font-weight:'+(n==='Bold'?'700':'400')+'}').join('')
const libs=['','.worker'].map(sub=>encode('node_modules/pdfjs-dist/build/pdf'+sub+'.min.mjs'))
const scripts=['collection','app','drag','unused','review','navigation','import'].map(n=>src(n+'.js')).join('\n;\n')
const js='const seed='+JSON.stringify(sections)+',logo='+JSON.stringify(src('logo.svg'))+',libs='+JSON.stringify(libs)+';\n'+read('node_modules/fflate/umd/index.js')+';\n'+scripts+'\nselectVersion(state.current);'
const hash=require('node:crypto').createHash('sha256').update(js.replace(/\r\n/g,'\n')).digest('base64')
fs.writeFileSync('editor.html',`<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}' blob:; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>Resumate</title><style>${src('style.css')}${fonts}</style><body>
<header></header><main><aside><div id="tools"><div class="flex"><h1>Library</h1><div class="flex actions"><button class="outline" data-a="import">Import</button><button class="outline" id="add"></button></div></div>
<label id="search"><input type="search" placeholder="Search your library" aria-label="Search your library"></label></div>
<div id="list"></div></aside><article><div id="bar"></div><div id="canvas"><div id="frame"><div id="pages"></div></div></div></article></main>
<dialog></dialog><input hidden id="upload" type="file" accept=".pdf,.docx,.json"><script>${js}</script></body></html>`)
fs.mkdirSync('licenses',{recursive:true})
for(const [from,name] of [['node_modules/fflate/LICENSE','fflate'],['node_modules/pdfjs-dist/LICENSE','pdfjs'],['fonts/OFL.txt','EBGaramond'],['Apache-2.0.txt','codex'],['NOTICE.txt','NOTICE']])fs.copyFileSync(from,'licenses/'+name+'.txt')
const platform=process.platform, arch=process.arch
const vendor='node_modules/@openai/codex-'+platform+'-'+arch+'/vendor'
const triple=fs.readdirSync(vendor)[0]
const bin=path.join(vendor,triple,'bin')
fs.mkdirSync('runtime',{recursive:true})
for(const f of fs.readdirSync(bin))if(/^codex(?:\.exe|-windows-sandbox\.exe|-command-runner\.exe)?$/.test(f)){
 fs.copyFileSync(path.join(bin,f),'runtime/'+f)
 fs.chmodSync('runtime/'+f,0o755)
}
if(!fs.existsSync('runtime/'+(platform==='win32'?'codex.exe':'codex')))throw Error('Missing bundled Codex CLI')
