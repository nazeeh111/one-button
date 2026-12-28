import { readFileSync as read, writeFileSync as write, mkdirSync, copyFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { intro } from '../src/domain.js'
import { packProject } from '../src/book.js'
import { playerMarkup } from '../src/export.js'

// A tiny deterministic packer for this project's named-import-only modules.
// No npm install, network calls or dynamic evaluation are needed to use the studio.
const text=file=>read(file,'utf8')
const done=new Set()
function bundle(file){
  const name=basename(file,'.js')
  if(done.has(name))return ''
  done.add(name)
  const exported=[]
  let dep=''
  const data=text(file).replace(/^import \{([^}]+)\} from '([^']+)'/gm,(_,names,target)=>{
    dep+=bundle(resolve(dirname(file),target))
    return 'const {'+names.replaceAll(' as ',':')+'}=OB.'+basename(target,'.js')
  }).replace(/^export ((?:async )?(?:class|const|function)) ([\w$]+)/gm,(_,type,id)=>{
    exported.push(id)
    return type+' '+id
  })
  if(/^(import|export) /m.test(data)||/<\/script/i.test(data))throw Error('Unsupported module '+name)
  return dep+'\nOB.'+name+'=(()=>{\n'+data+'\nreturn {'+exported.join(',')+'}\n})()\n'
}
mkdirSync('docs',{recursive:true})
const logo=text('assets/mark.svg').trim()
const engine="'use strict'\nconst OB=Object.create(null)\n"+bundle('src/render.js')
const studio=bundle('src/app.js')+'\nOB.app.mount()'
const licenses=['LICENSE','assets/Lucide-LICENSE.txt','assets/Inter-OFL.txt'].map(text).join('\n\n')
const raw=text('src/shell.html').replace('</body>','<script type="application/json" id="licenses">'+JSON.stringify(licenses).replaceAll('<','\\u003c')+'</script></body>')
const data={FAVICON:encodeURIComponent(logo),FONT:read('assets/InterVariable.woff2').toString('base64'),STYLE:text('src/theme.css'),LOGO:logo,ENGINE:engine,STUDIO:studio}
const page=raw.replace(/%%([A-Z]+)%%/g,(_,k)=>data[k])
const key=createHash('sha256').update(page).digest('hex').slice(0,16)
write('docs/index.html',page)
write('docs/.nojekyll','')
copyFileSync('assets/mark.svg','docs/mark.svg')
write('docs/manifest.webmanifest',JSON.stringify({name:'One Button Studio',short_name:'One Button',icons:[{src:'mark.svg',type:'image/svg+xml',sizes:'any'}],start_url:'./',scope:'./',display:'standalone',background_color:'#000000',theme_color:'#000000'},null,2)+'\n')
write('docs/sw.js',text('src/sw.js').replace('BUILD_ID',key))
write('demo/when-the-sea-looked-up.onebutton.json',packProject(intro())+'\n')
const face=page.match(/<style id="face">([^<]*)<\/style>/)[1]
write('docs/film.html',playerMarkup(intro(),engine,face,licenses))
console.log('One Button',key,page.length+' characters')
