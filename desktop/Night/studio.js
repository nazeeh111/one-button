import {subjects,places,printArt,printPair,describe} from './prints.js'
const plain=sky=>({lens:0,sky,moon:0,a:false,b:false})
export const newPrints=()=>({index:0,pair:[plain(0),plain(1)]})
export function makeEdit(project,id){
  const {index,pair}=project
  if(id==='cross')return {index:1-index,pair}
  const state={...pair[index]}
  switch(id){
    case 'frameA':state.lens=1;break
    case 'frameB':state.lens=2;break
    case 'wide':state.lens=0;break
    case 'sky':state.sky=(state.sky+1)%3;break
    case 'phase':state.moon=(state.moon+1)%3;break
    case 'all':state.a=true;state.b=true;break
    case 'out':state.a=false;state.b=false;break
    case 'lightA':state.a=true;break
    case 'lightB':state.b=true;break
    default:throw Error('Unknown print action')
  }
  if(Object.keys(state).every(key=>state[key]===pair[index][key]))return project
  return {index,pair:pair.map((s,i)=>i===index?state:s)}
}
export function labelsAt(index){
  const [a,b]=subjects[index]
  const lamp=s=>index?s[0].toUpperCase()+s.slice(1)+' light':'Light '+s
  return {frameA:'Frame '+a,frameB:'Frame '+b,wide:'Wide view',phase:'Moon phase',all:'Light all',out:'Lights out',
    sky:'Sky color',cross:index?'Railway':'Harbor',lightB:lamp(b),lightA:lamp(a)}
}
const guidance=(project,teach)=>{
  const {pair,index}=project
  const s=pair[index]
  if(teach){
    if(!index)return 'Open My tools. Make a tool from Light train. Exclude Light all and include Light cabin with Teach from the list. Then open Harbor.'
    return 'Check My tools for the names that still match. You can always reach Light all from All controls.'
  }
  if(index===0){
    if(s.a&&pair[1].a)return 'Both lamps are lit. Choose Wide view in each scene to see the whole journey. Save prints keeps both framings.'
    if(s.a)return 'Choose Harbor. Frame the ferry there, then check List controls for a shortcut to its light.'
    if(s.lens===1)return 'Choose Light train through List controls. Look for the headlamp and the carriage windows.'
    return 'Try Pace and learning → Quick choice. Then choose Frame train followed by Light train. You can take any other direction.'
  }
  if(s.a||s.b)return 'Both scenes keep your changes. Try Wide view, switch back to Railway or save both prints as one SVG.'
  if(s.lens===1)return 'Open List controls. If you taught the move, look for Quick · Ferry light. You can also light the beacon instead.'
  return 'Choose Frame ferry, then look for a suggestion in List controls. Check what it would change before you activate it.'
}
function saveArt(pair){
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([printPair(pair)],{type:'image/svg+xml;charset=utf-8'}))
  link.href=url
  link.download='Night-Shift.svg'
  link.hidden=true
  document.body.append(link)
  try{link.click()}
  finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
}
export function mount(){
  const by=id=>document.getElementById(id)
  const teach=new URLSearchParams(location.search).has('teach')
  const buttons=Object.keys(labelsAt(0))
  let project=newPrints(),edits=[]
  function display(){
    const {index,pair}=project,s=pair[index],labels=labelsAt(index)
    by('print').innerHTML=printArt(index,s)
    by('where').textContent=places[index]
    by('scene').textContent='Scene '+(index+1)+' of 2'
    by('cue').textContent=guidance(project,teach)
    by('undo').disabled=!edits.length
    const states={frameA:s.lens===1,frameB:s.lens===2,wide:s.lens===0,lightA:s.a,lightB:s.b,all:s.a&&s.b,out:!s.a&&!s.b}
    for(const id of buttons){
      const b=by(id)
      b.textContent=labels[id]
      if(Object.hasOwn(states,id))b.setAttribute('aria-pressed',String(states[id]))
    }
    by('status').textContent=describe(index,s).split(' · ').slice(1).join(' · ')
  }
  for(const id of buttons)by(id).addEventListener('click',()=>{
    const next=makeEdit(project,id)
    if(next!==project){
      edits=[...edits.slice(-127),project]
      project=next
    }
    display()
  })
  by('undo').addEventListener('click',()=>{
    if(edits.length){project=edits.pop();display()}
  })
  by('save').addEventListener('click',()=>{
    try{
      saveArt(project.pair)
      by('status').textContent='Requested Night-Shift.svg with both prints. Check Downloads.'
    }catch{by('status').textContent='Could not request the file. Both prints are still here.'}
  })
  display()
}
