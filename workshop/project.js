import {answer,range,emptyLaw,validLaw,integer,requireThat,exactKeys,stage,validStage,interpret,difference,gridFor,replaceChar,cellEdit,changeSize,known,synthesize} from './core.js'
import {forecast} from './learner.js'

export const worlds=['Blank','Harbor','Orchard','Tide pool','City','Night sky','Paper']
export const characters=['Lantern','Moth','Paper bird','Jelly','Kite','Drawing']
export const colors=['Honey','Ice','Vermilion','Jade','Lilac','Ivory']
export const movements=['Drift','Cascade','Lift','Circle','Pulse','Still']
export const cameras=['Wide','Push in','Pull back','Follow left','Follow right']
export const takes=['Cut','Fade','Through night']
export const tempos=[180,250,375,500,675,800,1000,1500,2000,3000,4000]
export const effects=['Silent','Surf','Wind','Paper','Instrument']
export const instruments=['Glass','Air','Pluck']
export const views=['Film','Print','Diagram','Instrument']
export const limits={projects:16,scenes:12,rules:8,library:32,marks:16,bytes:2000000}
export const modes=['Movie','Poster','Experiment','Instrument']
export const palettes={
  Honey:['#ffbd70','#fff7ce'],Ice:['#8adfff','#e3faff'],Vermilion:['#ff8261','#ffdfcc'],
  Jade:['#77e8be','#d8ffe7'],Lilac:['#c6b1ff','#faebff'],Ivory:['#ffefdc','#fffcfd']
}
export const copy=x=>structuredClone(x)
export const packed=x=>JSON.stringify(x)
export const same=(a,b)=>packed(a)===packed(b)
export const seconds=shot=>shot.stage.height*shot.tempo/1000
export const duration=work=>work.scenes.reduce((sum,s)=>sum+seconds(s),0)
export const validText=(s,cap,empty=false)=>typeof s==='string'&&(empty||!!s.trim())&&[...s].length<=cap&&
  !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
export const emptyDrawing='0'.repeat(81)
export const iconDrawing='000010000001111100010010010110010011001111100001010100010010010100010001000010000'
export function rule(name='New technique',law=emptyLaw,origin='me'){
  const sources={me:'u',machine:'a',example:'e',combined:'c',derived:'d'}
  requireThat(validText(name,48)&&validLaw(law)&&Object.hasOwn(sources,origin),'Invalid technique')
  return {name,law,origin:[...law].map(v=>v==='?'?'?':sources[origin]).join('')}
}
export function validRule(r){
  return exactKeys(r,['name','law','origin'])&&validText(r.name,48)&&validLaw(r.law)&&
    typeof r.origin==='string'&&r.origin.length===64&&[...r.origin].every((m,i)=>r.law[i]==='?'?m==='?':'uaecd'.includes(m))
}
export function revise(r,code,value,by='u'){
  requireThat(validRule(r)&&['u','a','c','d','e'].includes(by),'Invalid provenance')
  return {...r,law:answer(r.law,code,value,{revise:true}),origin:replaceChar(r.origin,code,value==='?'?'?':by)}
}
export function mergeRules(a,b,op){
  requireThat(validRule(a)&&validRule(b)&&['either','both','different','unless','complete'].includes(op),'Invalid combination')
  const result=range(64).map(i=>{
    const x=a.law[i],y=b.law[i]
    if(op==='complete')return x==='?'?y:x
    if(op==='either'&&(x==='1'||y==='1'))return '1'
    if(op==='both'&&(x==='0'||y==='0'))return '0'
    if(op==='unless'&&(x==='0'||y==='1'))return '0'
    if(x==='?'||y==='?')return '?'
    if(op==='different')return x===y?'0':'1'
    return op==='either'?'0':'1'
  })
  return rule(['Either','Both','Different','Unless','Together'][['either','both','different','unless','complete'].indexOf(op)],result.join(''),'combined')
}
export function transform(r,how){
  requireThat(['mirror','invert','quiet','reset'].includes(how)&&validRule(r),'Invalid transform')
  if(how==='reset')return rule(r.name)
  let out=rule(r.name)
  for(let i=0;i<64;i++){
    const index=how==='mirror'?(i&58)+((i&1)<<2)+((i&4)>>2):i
    const v=r.law[index]
    if(v==='?'||how==='quiet'&&r.origin[index]==='a')continue
    out=revise(out,i,how==='invert'?(v==='1'?'0':'1'):v,how==='quiet'?r.origin[index]:'d')
  }
  return out
}
export function shot(name='Scene 1',s=stage(),index=0){
  return {name,stage:{...s},order:String(index).repeat(s.height-1),world:'Blank',character:'Lantern',
    color:'Honey',movement:'Drift',camera:'Wide',cut:'Cut',tempo:675,caption:'',drawing:emptyDrawing,points:[],
    sound:'Silent',instrument:'Glass',notes:Array(s.width).fill(0),volume:35}
}
export function newWork(name='Untitled',mode='Movie'){
  requireThat(validText(name,60)&&modes.includes(mode),'Invalid work')
  return {name,mode,scenes:[],rules:[rule()]}
}
function family(bits){
  return range(64).map(i=>bits[i&7]).join('')
}
export function example(){
  const a=shot('The first fire',stage(11,14))
  Object.assign(a,{world:'Orchard',character:'Moth',color:'Honey',camera:'Push in',tempo:675,caption:'Where does a small light go when it is missed?'})
  a.stage.seed='00000100000'
  const b=shot('The river answers',stage(14,12),1)
  Object.assign(b,{world:'Tide pool',character:'Jelly',movement:'Lift',color:'Ice',camera:'Follow right',tempo:800,cut:'Through night',caption:'It waits under the water.'})
  b.stage.seed='01000000000010';b.stage.wrap=true
  const c=shot('The return',stage(13,11))
  Object.assign(c,{world:'Harbor',character:'Paper bird',movement:'Cascade',color:'Ivory',camera:'Pull back',tempo:800,cut:'Fade',caption:'Until another light asks the same question.'})
  c.stage.seed='1010000000101';c.stage.wrap=true
  c.order='0101010101'
  return {name:'Where Lost Lights Go',mode:'Movie',scenes:[a,b,c],
    rules:[rule('Pass the light',family('01011010'),'example'),rule('A single neighbor',family('01101000'),'example')]}
}
export function teachingExample(){
  const a=shot('At dusk',stage(9,9))
  a.world='Night sky';a.character='Kite';a.stage.seed='000010000'
  a.caption='I want the silence to travel.'
  a.color='Vermilion'
  return {name:'Teach the sky',mode:'Movie',scenes:[a],rules:[rule('A new response')]}
}
export function validShot(c,n){
  return exactKeys(c,Object.keys(shot()))&&validText(c.name,48)&&validStage(c.stage)&&
    typeof c.order==='string'&&c.order.length===c.stage.height-1&&[...c.order].every(v=>/^[0-7]$/.test(v)&&Number(v)<n)&&
    worlds.includes(c.world)&&characters.includes(c.character)&&colors.includes(c.color)&&movements.includes(c.movement)&&
    cameras.includes(c.camera)&&takes.includes(c.cut)&&tempos.includes(c.tempo)&&validText(c.caption,160,true)&&
    typeof c.drawing==='string'&&c.drawing.length===81&&!/[^01]/.test(c.drawing)&&
    Array.isArray(c.points)&&c.points.length<=limits.marks&&range(c.points.length).every(i=>Array.isArray(c.points[i])&&
      c.points[i].length===2&&integer(c.points[i][0],0,16)&&integer(c.points[i][1],0,8))&&
    effects.includes(c.sound)&&instruments.includes(c.instrument)&&integer(c.volume,0,70)&&
    Array.isArray(c.notes)&&c.notes.length===c.stage.width&&range(c.notes.length).every(i=>c.notes[i]===0||integer(c.notes[i],36,84))
}
export function validWork(w){
  return exactKeys(w,['name','mode','scenes','rules'])&&validText(w.name,60)&&modes.includes(w.mode)&&
    Array.isArray(w.rules)&&integer(w.rules.length,1,limits.rules)&&range(w.rules.length).every(i=>validRule(w.rules[i]))&&
    Array.isArray(w.scenes)&&w.scenes.length<=limits.scenes&&range(w.scenes.length).every(i=>validShot(w.scenes[i],w.rules.length))
}
export function rowsFor(work,scene) {
  return interpret(scene.stage,work.rules.map(r=>r.law),scene.order)
}
export function renderable(work) {
  return validWork(work)&&work.scenes.length>0&&work.scenes.every(s=>rowsFor(work,s).complete)
}
export function resizeScene(c,w,h){
  const next=changeSize(c.stage,w,h)
  return {...c,stage:next,order:c.order.slice(0,h-1).padEnd(h-1,c.order.at(-1)),notes:range(w).map(i=>c.notes[i]??0)}
}
export function suggest(w,index,model,library){
  const scene=w.scenes[index]
  const proposal=forecast(scene.stage,w.rules.map(r=>r.law),scene.order,model,library)
  const next=copy(w)
  for(const r of proposal.records)next.rules[r.bank]=revise(next.rules[r.bank],r.code,r.value,'a')
  return {work:next,records:proposal.records}
}
export function compareWorks(before,after){
  requireThat(validWork(before)&&validWork(after),'Cannot compare invalid work')
  let locked=0,changed=0,added=0,unresolved=0
  const labels=[]
  for(const [i,s] of after.scenes.entries()){
    const old=before.scenes[i]
    const a=rowsFor(after,s),newGrid=gridFor(a,s.stage)
    unresolved+=[...newGrid].filter(v=>v==='?').length
    if(!old||old.stage.width!==s.stage.width||old.stage.height!==s.stage.height){
      labels.push(s.name+' · '+s.stage.width+' × '+s.stage.height)
      continue
    }
    const b=rowsFor(before,old)
    const diff=difference(gridFor(b,old.stage),newGrid)
    changed+=diff.changed
    added+=diff.lit
    for(let j=0;j<s.stage.pins.length;j++)if(s.stage.pins[j]!=='?'&&s.stage.pins[j]===old.stage.pins[j])locked++
    if(diff.changed||!same(old,s))labels.push(s.name+' · '+diff.changed+' cells')
  }
  return {changed,locked,added,unresolved,labels,sceneDelta:after.scenes.length-before.scenes.length}
}
export function manufacture(w,i,name){
  const c=w.scenes[i],result=rowsFor(w,c)
  requireThat(result.complete,'Finish the picture before learning its rule.')
  const s={...c.stage,pins:'?'.repeat(c.stage.pins.length)}
  const fit=synthesize(s,gridFor(result,c.stage))
  return {learned:rule(name,fit.law,'derived'),exceptions:fit.count,stage:fit.stage}
}
export function composeTrack(scene,which,first=1,last=scene.stage.height-1){
  requireThat(integer(which,0,7)&&integer(first,1,scene.stage.height-1)&&integer(last,first,scene.stage.height-1),'Invalid beat range')
  return {...scene,order:scene.order.slice(0,first-1)+String(which).repeat(last-first+1)+scene.order.slice(last)}
}
export function initialState(){
  return {version:1,projects:[example()],active:0,scene:0,library:[],preferences:{
    step:1600,extra:650,guard:280,boundary:0,cycles:3,read:false,large:false,still:false,assist:true,click:false}}
}
export function validState(s){
  if(!exactKeys(s,['version','projects','active','scene','library','preferences'])||s.version!==1||
    !Array.isArray(s.projects)||!integer(s.projects.length,1,limits.projects)||
    !range(s.projects.length).every(i=>validWork(s.projects[i]))||!integer(s.active,0,s.projects.length-1)||
    !integer(s.scene,0,Math.max(0,s.projects[s.active].scenes.length-1))||
    !Array.isArray(s.library)||s.library.length>limits.library||!range(s.library.length).every(i=>validRule(s.library[i])))return false
  const p=s.preferences
  return exactKeys(p,Object.keys(initialState().preferences))&&integer(p.step,800,12000)&&p.extra===650&&
    integer(p.guard,110,750)&&[0,220,380].includes(p.boundary)&&[2,3,5].includes(p.cycles)&&
    ['read','large','still','assist','click'].every(k=>typeof p[k]==='boolean')
}
export function addProject(s,w){
  requireThat(s.projects.length<limits.projects&&validWork(w),'Project limit reached or invalid project')
  s.active=s.projects.length
  s.projects.push(copy(w))
  s.scene=0
}
export function borrowRule(s,i){
  const w=s.projects[s.active]
  requireThat(w.rules.length<limits.rules&&validRule(s.library[i]),'No room or missing technique')
  w.rules.push(copy(s.library[i]))
  return w.rules.length-1
}
export function forgetRule(w,index){
  requireThat(integer(index,0,w.rules.length-1)&&w.rules.length>1&&!w.scenes.some(s=>s.order.includes(String(index))),'This technique still has scenes attached')
  w.rules.splice(index,1)
  for(const c of w.scenes)c.order=[...c.order].map(x=>Number(x)>index?String(Number(x)-1):x).join('')
}
export function pinsFromDrawing(c,drawing){
  requireThat(typeof drawing==='string'&&drawing.length===81&&!/[^01]/.test(drawing),'Invalid drawing')
  const obj=resizeScene(c,9,9)
  obj.stage={...obj.stage,seed:drawing.slice(0,9),pins:drawing.slice(9)}
  return obj
}
export function audienceFrame(work,scene,time){
  requireThat(validWork(work)&&integer(scene,0,work.scenes.length-1),'Invalid scene')
  const shot=work.scenes[scene],result=rowsFor(work,shot)
  requireThat(result.complete,'Unanswered decisions remain')
  const i=Math.max(0,Math.min(shot.stage.height-1,Math.floor(time*1000/shot.tempo)))
  return {beat:i,row:result.rows[i],sources:result.facts.slice(i*shot.stage.width,(i+1)*shot.stage.width)}
}
export function compiled(work){
  requireThat(renderable(work),'Complete each scene before export.')
  // Only the rendered rows and visible performance settings leave the
  // studio. Counterfactual answers, other works and timing data stay local.
  return {title:work.name,mode:work.mode,scenes:work.scenes.map(s=>{
    const {stage:structure,order,...visual}=s
    const result=rowsFor(work,s)
    const sound=s.sound==='Instrument'
    return {...visual,notes:sound?s.notes.slice():s.notes.map(()=>0),
      drawing:s.character==='Drawing'?s.drawing:emptyDrawing,
      width:structure.width,height:structure.height,rows:result.rows}
  })}
}
