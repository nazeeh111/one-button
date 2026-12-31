// A film can take someone else's suggestion or an entirely new spelling.
// Keep each cut isolated until the director approves an exact replacement.
import {item,goBack} from './navigation.js'
import {compiled,copy,validText,validWork} from './project.js'
import {requireThat} from './core.js'
import {useMessages} from '../words/host.js'
import {lettersByGroup} from '../protocol/groups.js'

export const nameGroups=Object.freeze([3,1,3,2,0])
const combinations=nameGroups.reduce((n,g)=>n*lettersByGroup[g].length,1)
const readouts=[
  ['An echo','Begin on paper. Finish under water.'],
  ['A refusal','Let the moth leave the light.'],
  ['A question','Start at sea. Make the first scene the answer.']
]
export function namedCut(film,name,direction){
  requireThat(validWork(film)&&film.mode==='Movie'&&film.scenes.length===3&&
    validText(name,24)&&Number.isInteger(direction)&&direction>=0&&direction<3,'Check the three scenes, title and ending.')
  const w=copy(film)
  const captions=[
    ['i wrote “'+name+'” in the dark.','a moth read it aloud.','by morning, the sea knew it too.'],
    ['the paper called me '+name+'.','the light called me home.','i chose the open water.'],
    ['who taught the sea to write?','i followed a moth inland.','it drew one word. '+name]
  ][direction]
  w.name=name
  if(direction===2)w.scenes.reverse()
  for(const [i,c] of w.scenes.entries())c.caption=captions[i]
  if(direction===1){
    w.scenes[1].camera='Pull back'
    w.scenes[2].cut='Through night'
    w.scenes[2].camera='Push in'
  }else if(direction===2){
    w.scenes[0].cut='Cut'
    w.scenes[2].cut='Fade'
    w.scenes[2].camera='Push in'
  }
  requireThat(validWork(w),'The title is too long for this version.')
  return w
}
export function nameHome(editor){
  const e=editor
  requireThat(e.archive.temporary,'Choose a temporary film to try this story.')
  const source=e.work,revision=e.archive.version
  const fresh=()=>e.work===source&&revision===e.archive.version
  const play=(work,done)=>e.effect('play',compiled(work),done)
  function direct(word,version,leave){
    if(!fresh()||version!==revision)return e.home()
    const candidates=readouts.map((_,i)=>namedCut(source,word,i))
    const options=candidates.map((work,i)=>item('ending'+i,...readouts[i],()=>review(i),{work,index:2,future:true}))
    const again=()=>e.show('What does “'+word+'” mean?','Choose an ending to inspect. You can watch every cut before deciding.',[
      ...options,goBack(leave,'Change the name')
    ],{work:source,index:1})
    function review(i){
      const w=candidates[i]
      const inspect=()=>review(i)
      const changes={draftRows:w.scenes.map((s,j)=>({original:source.scenes[j].caption,alternative:s.caption}))}
      const accept=()=>e.confirm('Keep this cut?',i===2?'Use the new title, captions, reversed scene order, cuts and camera. Undo restores the original.':
        i===1?'Use the new title, captions, camera and cut. Undo restores the original.':
        'Change the title and captions. Undo restores the original.','Keep this cut',()=>{
          if(!fresh())return e.home()
          e.edit(s=>{s.projects[s.active]=copy(w);s.scene=0},()=>e.home(),'Your film. Every scene is editable. Export a copy to keep it.')
        },inspect,changes)
      e.show(readouts[i][0],'A is the original. B is your cut. The title will be “'+word+'”.',[
        item('watch','Watch this cut','Press once to interrupt',()=>play(w,inspect)),
        item('keep','Choose this version','Check the replacement first',accept),
        item('inspect','Read each caption','One scene at a time',()=>e.list('Your captions','The full line in each scene.',
          w.scenes.map((s,j)=>item('line'+j,(j+1)+' · '+s.name,s.caption,()=>e.show(s.name,s.caption,[goBack(inspect)],{writing:s.caption}))),inspect)),
        goBack(again,'Other endings')
      ],changes)
    }
    again()
  }
  const start=sample=>useMessages(e,{destination:'a film title, up to 24 units',limit:24,close:open,apply:direct,
    startGroups:sample?nameGroups:null})
  const open=()=>e.show('The moth needs a name',
    'Five letter groups. Two guesses. '+combinations.toLocaleString('en')+' possible names. Pick Exact letters to try “zivra” or invent your own.',[
      item('join','Take the switch','Start after five simulated choices',()=>start(true)),
      item('watch','Watch an example','A scripted cut · 20 seconds',()=>play(namedCut(source,'zivra',2),open)),
      item('name','Give it any name','Start with a blank message',()=>start(false)),
      item('direct','Edit the film yourself','Open all three scenes',()=>e.home())
    ],{work:source,index:1})
  open()
}
