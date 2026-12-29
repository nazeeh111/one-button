import {makeClip,copy} from './domain.js'
import {teachLoop,repeatSelection} from '../protocol/rhythm.js'
import {applyWord} from './language.js'
import {check} from '../protocol/review.js'

export const opening='0101001'
export function firstLight(){
  return {name:'First light',ops:[{key:'palette',how:'set',value:'Ember'},{key:'light',how:'set',value:'Radiant'}]}
}

// A compact new film for trying a freshly learned pattern in practice mode.
export function afterDark(){
  const shots=[
    ['Forest','Moth','Jade','Fireflies','Rise','Distant','Push in'],
    ['City','Moth','Midnight','Rain','Cross right','Medium','Pan right'],
    ['Viaduct','Red kite','Blue hour','Rain','Rise','Large','Pull out'],
    ['Dunes','Balloon','Rose','Clear','Float','Small','Wide'],
    ['Fjords','Balloon','Ink','Stars','Rise','Large','Push in'],
    ['Orbit','Balloon','Blue hour','Stars','Rise','Distant','Pan left'],
    ['Orbit','Moon jelly','Midnight','Meteor shower','Float','Immense','Pull out'],
    ['Deep sea','Moon jelly','Jade','Fireflies','Dive','Medium','Push in'],
    ['Deep sea','Sky whale','Glacier','Clear','Rise','Distant','Pull out'],
    ['Fjords','Sky whale','Blue hour','Snow','Cross left','Large','Pan left'],
    ['Beacon','Sky whale','Rose','Clear','Rise','Small','Wide'],
    ['Beacon','Moth','Gold','Fireflies','Float','Large','Push in']
  ]
  return {kind:'film',title:'After Dark',clips:shots.map(([place,actor,palette,weather,action,size,lens],i)=>
    makeClip({place,actor,palette,weather,action,size,lens,seconds:i===11?5:3,light:i===11?'Bright':'Low',cut:i%3?'Cut':'Dissolve'}))}
}

// Both cuts use the same production learner. The answer to the imaginary
// eleventh shot identifies the loop before the new project is rendered.
export function screening(ending){
  check(['whale','moth'].includes(ending),'Choose the whale or the moth.')
  const whale=ending==='whale'
  const {next}=teachLoop(opening)
  check(next.i===10&&next.end===10&&next.accent,'The lesson has changed.')
  const {choice}=teachLoop(opening,[{query:next,value:whale}])
  const word={...firstLight(),rhythm:choice}
  const source=afterDark()
  source.title='The Eleventh Shot'
  const lines=[
    'A moth caught the last light of day.',
    '',
    'The wind asked to borrow it.',
    '',
    'Just for a minute.',
    'Then the stars asked.',
    '',
    'And then the sea.',
    '',
    'There was enough for one more wish.',
    whale?'The whale wished for a sky to swim in.':'The whale carried it back.',
    whale?'The moth found its way home in the dark.':'The moth left the light on for everyone.'
  ]
  source.clips.forEach((clip,i)=>{clip.caption=lines[i]})
  const project=copy(source)
  const marks=repeatSelection(choice,project.clips.map(()=>true))
  project.clips=project.clips.map((clip,i)=>marks[i]?applyWord(word,clip).result:clip)
  return {ending,project,source,word,marks}
}

export function editScreening(b,ending){
  check(!b.storage,'Open the film in a temporary session.')
  const {source,word,project}=screening(ending)
  b.addProject(source)
  b.storeWord(word.name,word.ops,undefined,word.rhythm)
  b.change(word.name,s=>{s.projects[s.active]=copy(project)})
}

