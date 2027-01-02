import './evidence.js'
import './score.js'
import { Script } from 'node:vm'
import { readFileSync as read, writeFileSync as write, mkdirSync, copyFileSync } from 'node:fs'
import { basename, dirname, resolve, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { intro } from '../src/domain.js'
import {readCues} from '../recut/subtitles.js'
import { lineFilm } from '../src/line.js'
import { packProject,packWord } from '../src/book.js'
import {screening} from '../src/short.js'
import { playerMarkup } from '../src/export.js'
import {safeText,playerFile} from '../workshop/output.js'
import {example} from '../workshop/project.js'
import {printArt} from '../desktop/Night/prints.js'

// A tiny deterministic packer for this project's named-import-only modules.
// No npm install, network calls or dynamic evaluation are needed to use the studio.
const text=file=>read(file,'utf8')
const done=new Map()
function bundle(file){
  const path=resolve(file)
  if(done.has(path))return ''
  // Different folders may legitimately use the same basename. Each import
  // must resolve to its own module, even inside the standalone release.
  const short=basename(file,'.js')
  const name=[...done.values()].some(v=>v.name===short)?
    relative(process.cwd(),path).replaceAll(sep,'/').slice(0,-3):short
  const exported=[]
  done.set(path,{name,exported})
  let dep=''
  const data=text(file).replace(/^import \{([^}]+)\} from '([^']+)'/gm,(_,names,target)=>{
    const imported=resolve(dirname(file),target)
    dep+=bundle(imported)
    const entry=done.get(imported)
    for(const raw of names.split(',')){
      const id=raw.trim().split(/\s+/)[0]
      if(id&&!entry.exported.includes(id))throw Error(file+' imports missing '+id+' from '+target)
    }
    return 'const {'+names.replaceAll(' as ',':')+'}=OB['+JSON.stringify(entry.name)+']'
  }).replace(/^export ((?:async )?(?:class|const|function)) ([\w$]+)/gm,(_,type,id)=>{
    exported.push(id)
    return type+' '+id
  })
  if(/^(import|export) /m.test(data)||/<\/script/i.test(data))throw Error('Unsupported module '+name)
  return dep+'\nOB['+JSON.stringify(name)+']=(()=>{\n'+data+'\nreturn {'+exported.join(',')+'}\n})()\n'
}
mkdirSync('docs',{recursive:true})
const logo=text('assets/mark.svg').trim()
const engine="'use strict'\nconst OB=Object.create(null)\n"+bundle('src/render.js')
const studio=bundle('src/app.js')+'\nOB.app.mount()'
const licenses=['LICENSE','assets/Lucide-LICENSE.txt','assets/Inter-OFL.txt'].map(text).join('\n\n')
const raw=text('src/shell.html').replace('</body>','<script type="application/json" id="licenses">'+JSON.stringify(licenses).replaceAll('<','\\u003c')+'</script></body>')
const data={FAVICON:encodeURIComponent(logo),FONT:read('assets/InterVariable.woff2').toString('base64'),STYLE:text('src/theme.css')+'\n'+text('src/desk.css')+'\n'+text('src/keyboard.css')+'\n'+text('src/proof.css')+'\n'+text('src/premiere.css'),LOGO:logo,ENGINE:engine,STUDIO:studio}
const cutStyle=text('recut/suite.css')
const cutPanel=text('recut/panel.html').replace('%%LOGO%%',()=>logo)
data.CUTPANEL='<style>'+cutStyle+'</style>'+cutPanel
const page=raw.replace(/%%([A-Z]+)%%/g,(_,k)=>data[k])
for(const match of page.matchAll(/<script(?: id="engine")?>([\s\S]*?)<\/script>/g))new Script(match[1])
write('docs/index.html',page)
const screeningPage=page.replace('<html lang="en"','<html data-premiere lang="en"')
  .replace('<title>One Button · Film studio</title>','<title>The Eleventh Shot · One Button</title>')
  .replace('One Button · Direct a film with one switch','The Eleventh Shot · An interactive film')
  .replace('https://nazeeh111.github.io/one-button/cover.jpg','https://nazeeh111.github.io/one-button/eleven.jpg')
  .replace('A whale flies through moonlight past a keeper standing beside a lighthouse.','A whale crosses a sunlit sky above a lighthouse.')
  .replace('Try a complete animated short. Change any shot and teach the studio a new move, one press at a time.','A moth carries the last light of day. Decide who keeps it, then edit the film with a single switch.')
  .replace('property="og:url" content="https://nazeeh111.github.io/one-button/"','property="og:url" content="https://nazeeh111.github.io/one-button/eleven.html"')
write('docs/eleven.html',screeningPage)
write('docs/.nojekyll','')
for(const icon of ['mark.svg','mark-192.png','mark-512.png'])copyFileSync('assets/'+icon,'docs/'+icon)
write('docs/manifest.webmanifest',JSON.stringify({name:'One Button Studio',short_name:'One Button',id:'./',description:'Direct films, make messages and check file handoffs with a single switch.',icons:[{src:'mark-192.png',type:'image/png',sizes:'192x192'},{src:'mark-512.png',type:'image/png',sizes:'512x512'},{src:'mark.svg',type:'image/svg+xml',sizes:'any'}],start_url:'./',scope:'./',display:'standalone',shortcuts:[{name:'My workspace',url:'./start.html'},{name:'Recut',url:'./recut.html'},{name:'Night Shift',url:'./tools.html'},{name:'Name the moth',url:'./name.html'},{name:'Creative Workshop',url:'./workshop.html'},{name:'My words',url:'./rewrite.html?messages'},{name:'Rewrite selected text',url:'./rewrite.html'},{name:'The Eleventh Shot',url:'./eleven.html'},{name:'Write a message',url:'./?write'},{name:'Computer practice',url:'./desktop.html'},{name:'Prepare a handoff',url:'./?desk'},{name:'Practice with one switch',url:'./?trial&practice'}],background_color:'#000000',theme_color:'#000000'},null,2)+'\n')
write('demo/when-the-sea-looked-up.onebutton.json',packProject(intro())+'\n')
write('demo/a-question-takes-wing.onebutton.json',packProject(lineFilm())+'\n')
for(const ending of ['whale','moth']){
  const {project,word}=screening(ending)
  write('demo/eleven-'+ending+'.onebutton.json',packProject(project)+'\n')
  write('demo/first-light-'+ending+'.move.json',packWord(word)+'\n')
}
const face=page.match(/<style id="face">([^<]*)<\/style>/)[1]
write('docs/film.html',playerMarkup(intro(),engine,face,licenses))
write('docs/line.html',playerMarkup(lineFilm(),engine,face,licenses))
// Standalone practice has no access to the studio's state or the Mac.
done.clear()
const contactBook=JSON.parse(text('desktop/Web/rings.json'))
const appCode="'use strict'\nconst OB=Object.create(null)\n"+bundle('desktop/Web/mount.js')+
  '\nOB.mount.mount('+JSON.stringify(contactBook).replaceAll('<','\\u003c')+')'
new Script(appCode)
const trialVars={FAVICON:data.FAVICON,FONT:data.FONT,MARK:logo,STYLE:text('desktop/Web/trial.css'),SCRIPT:appCode,
  LICENSES:JSON.stringify(licenses).replaceAll('<','\\u003c')}
write('docs/desktop.html',text('desktop/Web/trial.html').replace(/%%([A-Z]+)%%/g,(_,k)=>trialVars[k]))
// Run the same optional page controls on the pre-existing results explorer
// and, with activeTab, on eligible pages in Chromium. Bundle all code locally.
done.clear()
const css=JSON.stringify(text('desktop/Browser/overlay.css'))
const layer="(()=>{\n'use strict'\nconst OB=Object.create(null)\n"+
  bundle('desktop/Browser/overlay.js')+
  "\nconst key=Symbol.for('one-button.page.v1')\nif(typeof window[key]==='function'){window[key]();return}\n"+
  "const script=document.currentScript\nconst link=script?.hasAttribute('data-ob-desk')?document.getElementById('reconnect'):null\n"+
  "const release=()=>{delete window[key];if(link){link.hidden=false;link.focus({preventScroll:true})}}\n"+
  "const hook=()=>{const drop=OB.overlay.connect(document,"+JSON.stringify(contactBook)+","+css+",release,script)\nif(drop)window[key]=drop}\n"+
  "if(link)link.onclick=e=>{if(e.isTrusted&&!window[key]){link.hidden=true;hook()}}\nhook()\n})()"
new Script(layer)
if(/<\/script/i.test(layer))throw Error('Unexpected tag in browser bundle')
write('docs/one-button-page.js',layer+'\n')
const explorer=text('docs/results.html').replace('</body>',()=>'<script data-ob-embedded>if(new URLSearchParams(location.search).has("control")){\n'+layer+'\n}</script></body>')
write('docs/results.html',explorer)
done.clear()
const night="'use strict'\n;(()=>{const OB=Object.create(null)\n"+bundle('desktop/Night/studio.js')+'\nOB.studio.mount()\n})()'
new Script(night)
const desk={FACE:face,LOGO:logo,STYLE:text('desktop/Night/desk.css'),LAYER:layer,STUDIO:night,
  FAVICON:data.FAVICON,LICENSES:JSON.stringify(licenses).replaceAll('<','\\u003c')}
write('docs/tools.html',text('desktop/Night/shell.html').replace(/%%([A-Z]+)%%/g,(_,k)=>desk[k]))
// A clean template carries the editor and one explicit JSON payload. Never
// serialize the live document or the host browser's personal library.
done.clear()
const viewer="'use strict'\nconst OB=Object.create(null)\n"+bundle('workshop/player.js')
new Script(viewer)
done.clear()
const workshop="'use strict'\nconst OB=Object.create(null)\n"+bundle('workshop/mount.js')+
  '\nOB.mount.mount('+safeText(JSON.parse(text('workshop/model.json')))+','+safeText(JSON.parse(text('workshop/ink.json')))+')'
new Script(workshop)
const workshopVars={FAVICON:data.FAVICON,FACE:face,MARK:logo,STYLE:text('workshop/theme.css'),VIEWER:safeText(viewer),
  LICENSES:safeText(licenses),SCRIPT:workshop,EMBED:'@@PROJECT@@',FRAME:'@@BASE@@'}
const frame=text('workshop/shell.html').replace(/%%([A-Z]+)%%/g,(_,k)=>workshopVars[k])
if((frame.match(/@@(PROJECT|BASE)@@/g)||[]).length!==2)throw Error('Workshop frame marker collision')
const workshopPage=frame.replace(/@@(PROJECT|BASE)@@/g,(_,k)=>k==='PROJECT'?'null':safeText(frame))
for(const match of workshopPage.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(match[1])
write('docs/workshop.html',workshopPage)
write('docs/ink.html',workshopPage.replace('<html lang="en">','<html data-ink lang="en">')
  .replace('<title>Workshop · One Button</title>','<title>Ink Tide · One Button</title>')
  .replace('property="og:title" content="Workshop · One Button"','property="og:title" content="Ink Tide · One Button"')
  .replace('https://nazeeh111.github.io/one-button/workshop.html','https://nazeeh111.github.io/one-button/ink.html')
  .replace('https://nazeeh111.github.io/one-button/cover.jpg','https://nazeeh111.github.io/one-button/ink-tide.jpg'))
copyFileSync('demo/ink-tide.jpg','docs/ink-tide.jpg')
write('docs/lights.html',playerFile(example(),viewer,face,licenses))
write('docs/zivra.html',playerFile(JSON.parse(text('demo/zivra.project.json')).value,viewer,face,licenses))
write('docs/name.html',workshopPage.replace('<html lang="en">','<html data-name lang="en">')
  .replace('<title>Workshop · One Button</title>','<title>Name the moth · One Button</title>')
  .replace('property="og:title" content="Workshop · One Button"','property="og:title" content="Name the moth · One Button"')
  .replace('property="og:url" content="https://nazeeh111.github.io/one-button/workshop.html"','property="og:url" content="https://nazeeh111.github.io/one-button/name.html"')
  .replace('/one-button/cover.jpg','/one-button/ink-tide.jpg'))
// The native host only exposes a JSON argument to its bundled, fixed
// decision engine. Neither document text nor a saved recipe is executable.
done.clear()
const rewriting="(()=>{\n'use strict'\nconst OB=Object.create(null)\n"+bundle('rewrite/mac.js')+'\nreturn OB.mac.createReader()\n})()'
new Script(rewriting)
write('desktop/Web/rewrite.js',rewriting+'\n')
done.clear()
const rewriteApp="'use strict'\nconst OB=Object.create(null)\n"+bundle('rewrite/app.js')+'\nOB.app.mount()'
new Script(rewriteApp)
const rewriteVars={FAVICON:data.FAVICON,FACE:face,MARK:logo,STYLE:text('rewrite/theme.css'),SCRIPT:rewriteApp,LICENSES:safeText(licenses)}
write('docs/rewrite.html',text('rewrite/shell.html').replace(/%%([A-Z]+)%%/g,(_,k)=>rewriteVars[k]))
// Reuse the exact Studio renderer for previews, the player and export.
done.clear()
bundle('src/render.js')
const cutcode=bundle('recut/mount-cut.js')+'\nOB["mount-cut"].mountCut()'
new Script(engine+cutcode)
const cutVars={FAVICON:data.FAVICON,FACE:face,STYLE:cutStyle,PANEL:cutPanel,ENGINE:engine,SCRIPT:cutcode,LICENSES:safeText(licenses)}
write('docs/recut.html',text('recut/shell.html').replace(/%%([A-Z]+)%%/g,(_,k)=>cutVars[k]))
done.clear()
const captionText=text('demo/recut/keep-the-kite.vtt').trimEnd()+'\n'
const cinema="'use strict'\nconst OB=Object.create(null)\n"+bundle('recut/cinema.js')+
  '\nOB.cinema.cinema('+safeText(readCues(captionText))+')'
new Script(cinema)
const cinemaVars={FAVICON:data.FAVICON,FACE:face,LOGO:logo,SCRIPT:cinema,LICENSES:safeText(licenses)}
write('docs/keep-the-kite.vtt',captionText)
write('docs/kite.html',text('recut/cinema.html').replace(/%%([A-Z]+)%%/g,(_,k)=>cinemaVars[k]))
// Trusted, fixed base editions. The three screening variants reuse their
// editor. The parent never receives a document, a label or an action.
done.clear()
const room="'use strict'\nconst OB=Object.create(null)\n"+bundle('src/room.js')+'\nOB.room.mount()'
new Script(room)
const apps=Object.fromEntries(['index','workshop','rewrite','desktop','tools','recut'].map(name=>[name,text('docs/'+name+'.html')]))
const jpeg=file=>read(file).toString('base64')
const roomVars={FAVICON:data.FAVICON,FACE:face,LOGO:logo,STYLE:text('src/room.css'),SCRIPT:room,
  RAIL:printArt(0,{lens:0,sky:0,moon:0,a:true,b:true}),STUDIO:jpeg('docs/cover.jpg'),
  INK:jpeg('docs/ink-tide.jpg'),ELEVEN:jpeg('docs/eleven.jpg'),PRACTICE:jpeg('demo/the-wrong-light.jpg'),
  APPS:JSON.stringify(apps).replaceAll('<','\\u003c')}
write('docs/start.html',text('src/room.html').replace(/%%([A-Z]+)%%/g,(_,k)=>roomVars[k]))
const hash=createHash('sha256').update(text('src/sw.js'))
for(const file of ['index.html','manifest.webmanifest','mark.svg','film.html','line.html','eleven.html','results.html','desktop.html','workshop.html','ink.html','lights.html','name.html','zivra.html','rewrite.html','tools.html','recut.html','start.html','mark-192.png','mark-512.png']){
  hash.update(file).update(read('docs/'+file))
}
const key=hash.digest('hex').slice(0,16)
write('docs/sw.js',text('src/sw.js').replace('BUILD_ID',key))
console.log('One Button',key,page.length+' characters')
