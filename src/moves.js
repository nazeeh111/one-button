import {proposeRhythm} from './rhythm-menu.js'
import { hasBend,bend,bendNote } from './gesture.js'
import { figureStyles, validValue, fieldNames, maxPoints, maxWords, tell, same, copy, clamp, makeClip, shared, describe } from './domain.js'
import { induce, hypotheses, program, probe, refine, discover, compose, applyWord, explain, maxOps, wordTitle, describeWord } from './language.js'
import { uniqueName } from './book.js'
import { batch,shotId } from '../protocol/timeline.js'
import { option as o, menu, plural, shortening } from './items.js'

function titleFor(word) {
  if(word.rhythm)return word.rhythm.length+'-step rhythm'
  return word.ops.length===1?explain(word.ops[0]):plural(word.ops.length,'instruction')
}
function startLesson(editor,from,to,groups=induce(from,to)) {
  if(!groups.length){editor.notify('Change a visual detail first.');return}
  editor.go('lesson',{from,to,groups})
}
function practiceWord(editor,ops,clip,note='') {
  editor.go('name',{ops,clip,note})
}
function drawPage(editor,f) {
  const c=editor.book.clip, path=f.path
  const [x,y]=path.at(-1), count=path.length, space=count<maxPoints
  const clip={...c,path}
  const next=(id,label,dx,dy,icon)=>{
    const nx=x+dx,ny=y+dy
    if(nx<0||nx>8||ny<0||ny>8||!space)return null
    return o(id,label,()=>{path.push([nx,ny])},icon)
  }
  const note=(space?'Add a point. Repeat to hold still.':'Full path. Finish or step back.')+' '+count+' of '+maxPoints+'.'
  return menu(f.asInk?'Draw a figure':'Draw a path',f.asInk?'Use the dots to draw one line, then choose how to bring it to life. '+count+' of '+maxPoints+'.':note,[
    next('up','Up',0,-1,'ArrowUp'),next('right','Right',1,0,'ArrowRight'),
    next('down','Down',0,1,'ArrowDown'),next('left','Left',-1,0,'ArrowLeft'),
    !f.asInk&&next('hold','Hold here',0,0,'Pause'),
    count>1&&o('pop','Undo point',()=>{path.pop()},'Undo2'),
    f.asInk?count>1&&o('finish','Bring it to life',()=>editor.go('ink',{path:copy(path)}),'Sparkles'):o('finish','Try this path',()=>editor.go('path-result',{clip:copy(clip)}),'Check'),
    o('path-tools','More tools',()=>editor.go('path-tools',{parent:f}),'Ellipsis')
  ],{clip:f.asInk?c:clip,path,all:true,backLabel:f.asInk?'Cancel drawing':'Cancel path'})
}

export function moveMenu(e,f) {
  const b=e.book,s=b.s,c=b.clip,p=b.project,words=s.words
  const openWord=(w,i)=>o('word-'+i,w.name,()=>e.go('word',{index:i}),'Spline',titleFor(w))
  switch(f.id) {
    case 'words':{
      const lesson=s.demonstration&&induce(s.demonstration,c).length>0
      const auto=b.prefs.learn?discover(s.examples):null
      return menu('My moves',words.length?'A move can travel between films and messages.':'Teach a change once. Reuse it in another film or message.',[
        words.length&&o('library','Use a move',()=>e.go('library'),'BookOpen',plural(words.length,'move')),
        lesson&&o('teach','Learn my changes',()=>startLesson(e,s.demonstration,c),'BrainCircuit',plural(induce(s.demonstration,c).length,'detail')),
        auto&&o('pattern','Repeated pattern',()=>startLesson(e,auto.from,auto.to,auto.groups),'Sparkles','2 examples'),
        o('draw','Draw a path',()=>{
          if(s.locks.includes('path'))e.go('locks')
          else e.go('draw',{path:[[4,4]]})
        },s.locks.includes('path')?'Lock':'Route',s.locks.includes('path')?'Locked':'One point at a time'),
        o('record','Start a lesson',()=>{
          b.change('start lesson',next=>{next.demonstration={...copy(c),caption:''}})
          e.home('Lesson started. Edit this '+e.type+', then choose My moves.')
        },'CircleDot','Mark this as the start'),
        o('transform','Transform motion',()=>e.go('transform'),'FlipHorizontal2'),
        words.length<maxWords&&o('import','Open move file',()=>e.effect('import'),'FolderOpen','System file picker')
      ])
    }
    case 'library':return menu('Move library','Choose a move to preview its effect.',words.map(openWord))
    case 'word':{
      const word=words[f.index]
      if(!word)return menu('Move unavailable','Return to the library.',[])
      const {result,skipped,gains}=applyWord(word,c,p.kind,s.locks)
      const changed=describe(c,result)
      const note=skipped.length?'Skipped '+skipped.map(k=>fieldNames[k].toLowerCase()).join(', ')+'.':gains.length?bendNote(Math.min(...gains)):shortening(describeWord(word),118)
      return menu(word.name,note,[
        word.rhythm&&o('repeat-rhythm','Repeat across the project',()=>e.go('rhythm-use',proposeRhythm(e,word,word.rhythm)),'GalleryHorizontalEnd',word.rhythm.length+' steps'),
        changed.length&&o('apply',word.rhythm?'Use on this '+e.type+' only':'Use this move',()=>{b.use(word);e.home('Used '+word.name)},'Check',plural(changed.length,'change')),
        o('preview-play','Watch preview',()=>e.effect('clip',{clip:result,kind:p.kind}),'Play'),
        p.clips.length>1&&o('scope','Across the project',()=>e.go('scope',{word}),'Clapperboard','Preview set'),
        o('instructions','See instructions',()=>e.go('rules',{word}),'ListChecks'),
        words.length&&o('join','Compose moves',()=>e.go('join',{word}),'Combine'),
        o('manage','Manage move',()=>e.go('manage-word',{index:f.index}),'Settings2'),
        skipped.length&&o('locks','Check locks',()=>e.go('locks'),'Lock')
      ],{all:true,clip:result,caption:changed.length?'Preview':'No effect here'})
    }
    case 'rules':return menu(f.word.name,'These instructions run in order.',f.word.ops.map((op,i)=>o('op-'+i,explain(op),()=>e.back(),'Check')))
    case 'manage-word':{
      const w=words[f.index]
      return menu(w.name,'Moves stay in your browser. You can also save an individual move file.',[
        o('name','Rename',()=>e.write('Rename move',w.name,36,str=>{
          b.change('rename move',z=>{
            const name=uniqueName(str,z.words,f.index)
            for(const u of z.usage)if(u.name===w.name)u.name=name
            z.words[f.index].name=name
          })
          e.home('Saved name')
        }),'PencilLine'),
        o('export','Save move file',()=>e.effect('word',{word:w}),'Download'),
        w.scope&&o('patterns','Saved pattern',()=>e.go('pattern-names',{ids:w.scope}),'ListChecks'),
        w.scope&&o('clear-pattern','Remove pattern',()=>{
          b.change('remove pattern',z=>{delete z.words[f.index].scope})
          e.home('Pattern removed. The move is still available.')
        },'Eraser'),
        o('forget','Forget move',()=>e.confirm('Forget '+w.name+'?','Already edited projects will keep their appearance.','Forget move',()=>{
          b.change('forget move',z=>{z.words.splice(f.index,1);z.usage=z.usage.filter(u=>u.name!==w.name)})
          e.home('Move removed')
        },'Trash2'),'Trash2')
      ])
    }
    case 'join':return menu('After '+f.word.name,'Pick another move. You can see the combined result before saving.',words.map((w,i)=>o('join-'+i,w.name,()=>{
      const ops=compose(f.word,w)
      if(ops.length>maxOps){e.notify('Combined move is too long');return}
      practiceWord(e,ops,applyWord({ops},c,p.kind,s.locks).result,'Runs '+f.word.name+' then '+w.name+'.')
    },'Combine',titleFor(w))))
    case 'draw':return drawPage(e,f)
    case 'path-tools':{
      const parent=f.parent
      const set=path=>{parent.path=path;e.back()}
      return menu('Path tools','Start at the centre or use a shape from the current shot.',[
        o('restart','Start at centre',()=>set([[4,4]]),'RefreshCw'),
        c.path.length&&o('reuse','Use original path',()=>set(copy(c.path)),'Route'),
        o('reverse','Reverse order',()=>set([...parent.path].reverse()),'Rewind'),
        o('flip','Reflect horizontally',()=>set(parent.path.map(([x,y])=>[8-x,y])),'FlipHorizontal2'),
        o('vertical','Reflect vertically',()=>set(parent.path.map(([x,y])=>[x,8-y])),'FlipVertical2'),
        o('corner','Start elsewhere',()=>e.go('origins',{set}),'Scan')
      ])
    }
    case 'origins':return menu('Starting point','This replaces the path you are drawing.',
      ['Top left','Top','Top right','Left','Centre','Right','Bottom left','Bottom','Bottom right'].map((label,j)=>o('origin-'+j,label,()=>{e.back();f.set([[1+(j%3)*3,1+Math.floor(j/3)*3]])},'Locate')))
    case 'gesture':{
      const gesture={key:'path',how:'bend',value:copy(f.path)}
      const {path,gain}=bend(c,f.path,p.kind)
      const clip={...c,path}
      return menu('Borrow the bend',bendNote(gain),[
        gain&&o('watch','Watch on this route',()=>e.effect('clip',{clip,kind:p.kind}),'Play'),
        words.length<maxWords&&o('save','Teach this gesture',()=>practiceWord(e,[gesture],clip,'Each use adds your bend to a different route.'),'BrainCircuit'),
        gain&&o('apply','Use on this shot',()=>{b.edit(clip,'add gesture');e.home('Gesture applied')},'Check')
      ],{clip,path:path.length?path:null,caption:'Test the bend'})
    }
    case 'path-result':return menu('Your path',plural(f.clip.path.length,'point')+'. Timing follows the shot rhythm.',[
      o('play','Watch path',()=>e.effect('clip',{clip:f.clip,kind:p.kind}),'Play'),
      o('keep','Use this path',()=>{b.edit(f.clip,'draw path');e.home('Path applied. Open My moves to teach it.')} ,'Check'),
      hasBend(f.clip.path)&&o('gesture','Borrow the bend',()=>e.go('gesture',{path:f.clip.path}),'Spline','Keep other routes'),
      words.length<maxWords&&o('teach','Save as a move',()=>practiceWord(e,[{key:'path',how:'set',value:f.clip.path}],f.clip,'This saves the path without changing the shot.'),'BookOpen'),
      !s.locks.includes('ink')&&validValue('ink',{style:'Wings',points:f.clip.path})&&o('ink','Turn into a figure',()=>e.go('ink',{path:copy(f.clip.path)}),'PencilLine')
    ],{clip:f.clip,caption:'Preview',backLabel:'Keep drawing'})
    case 'ink':{
      const path=f.path
      const original=copy(c)
      delete original.ink
      const eligible=p.clips.map((_,i)=>shotId(i)).filter((id,i)=>p.clips[i].ink&&!same(p.clips[i].ink.points,path))
      const across=()=>{
        const word={name:'Redraw figures',ops:[{key:'ink',how:'redraw',value:copy(path)}]}
        e.effect('desk-work',{job:'Trying this line',editorOnly:true,task:()=>batch(p,word,s.locks,eligible),next:value=>e.go('batch',{value})})
      }
      const valid=validValue('ink',{style:'Wings',points:path})
      if(!valid)return menu('Add another point','The line needs two different points. Return to the drawing to add one.',[],{backLabel:'Keep drawing'})
      const style=c.ink?.style||'Wings'
      const preview={...c,ink:{style,points:copy(path)}}
      return menu('Bring it to life',p.clips.length>1&&eligible.length?'Choose a new form for this shot. Redraw every figure keeps each existing form and replaces its line.':'One drawing, three interpretations. The travel path stays the same.',[
        ...figureStyles.map((style,i)=>{
          const ink={style,points:copy(path)},clip={...c,ink}
          return o('style-'+i,style,()=>e.go('ink-try',{ink}),'PencilLine',['Fold the line into wings','Join the dots with light','Turn the line into fins'][i],clip)
        }),
        p.clips.length>1&&eligible.length&&o('across','Redraw every figure',across,'Clapperboard','Preview · '+eligible.length),
        o('redraw','Edit the line',()=>e.go('draw',{path:copy(path),asInk:true}),'PencilLine'),
        c.ink&&o('remove','Remove the figure',()=>e.offers(original,'Remove figure'),'Eraser')
      ],{clip:preview,caption:'Your line · '+style})
    }
    case 'ink-try':{
      const ink=f.ink
      const solo=f.solo&&p.kind==='film'&&!s.locks.includes('actor')
      const ops=[{key:'ink',how:'set',value:ink}]
      if(solo)ops.push({key:'actor',how:'set',value:'None'})
      const clip=applyWord({ops},c,p.kind,s.locks).result
      const note=p.kind==='message'?'A moving mark above your message. The words are yours.':
        solo?'Your line becomes the subject. This replaces the existing subject.':c.actor==='None'?'Your line follows the shot’s movement.':'A new companion flies alongside your subject.'
      return menu(ink.style,note,[
        o('watch','Watch it move',()=>e.effect('clip',{clip,kind:p.kind}),'Play'),
        !same(clip,c)&&o('apply','Use this figure',()=>{b.edit(clip,ink.style);e.home('Added '+ink.style)},'Check'),
        p.kind==='film'&&c.actor!=='None'&&!s.locks.includes('actor')&&o('solo',solo?'Keep both subjects':'Make it the only subject',()=>{f.solo=!f.solo},'Fish'),
        words.length<maxWords&&o('save','Save as a move',()=>practiceWord(e,ops,clip,'Your mark can travel between projects.'),'BookOpen'),
        o('again','Try another form',()=>e.back(),'Shuffle')
      ],{clip,caption:'Preview'})
    }
    case 'transform':{
      const tools=[
        {key:'path',how:'rewind'},{key:'path',how:'reflect'},{key:'path',how:'upend'},
        {key:'action',how:'invert'},{key:'lens',how:'invert'},{key:'light',how:'invert'}
      ]
      return menu('Transform motion','Try a rule on this shot or save the rule for later.',tools.map((op,i)=>o('rule-'+i,explain(op),()=>{
        const out=applyWord({ops:[op]},c,p.kind,s.locks).result
        e.go('transform-rule',{op,out})
      },'Shuffle')))
    }
    case 'transform-rule':return menu(explain(f.op),same(c,f.out)?'No effect on this shot. You can still teach the rule.':'Your original is still on the timeline.',[
      !same(c,f.out)&&o('keep','Use change',()=>{b.edit(f.out,'transform');e.home('Change kept')},'Check'),
      o('save','Save as a move',()=>practiceWord(e,[f.op],f.out),'BookOpen')
    ],{clip:f.out,caption:'Preview'})
    case 'lesson':{
      const {groups,from,to}=f
      const q=probe(groups,from)
      const n=hypotheses(groups)
      const fixed=program(groups,true)
      if(!q)return menu('I found a rule',shortening(describeWord({ops:fixed}),134),[
        o('save','Name this move',()=>practiceWord(e,fixed,to),'BookOpen'),
        o('inspect','See instructions',()=>e.go('rules',{word:{name:'New move',ops:fixed}}),'ListChecks')
      ],{clip:to,caption:'Demonstration'})
      const begin=tell(q.start,q.key)
      const title=fieldNames[q.key]
      const answer=(outcome)=>{
        const g=refine(groups,q.start,outcome.end,q.key)
        e.go('lesson',{groups:g,from,to})
      }
      return menu('What did you mean?',title+' starts at '+begin+'. What should it become? '+plural(n,'possible rule')+'.',[
        ...q.outcomes.map((outcome,i)=>o('answer-'+i,tell(outcome.end,q.key),()=>answer(outcome),'GitBranch',outcome.ops.length===1?explain(outcome.ops[0]):plural(outcome.ops.length,'rule'),outcome.end)),
        o('exact','Use the exact changes',()=>practiceWord(e,induce(from,to).map(g=>g[0]),to,'Always use the values in the demonstration.'),'Equal'),
        o('see','Watch starting point',()=>e.effect('clip',{clip:q.start,kind:p.kind}),'Play')
      ],{clip:q.start,caption:'Test example',probe:q})
    }
    case 'name':{
      if(words.length>=maxWords)return menu('Library full','Remove a move before teaching another.',[])
      const suggested=wordTitle(f.ops,words.length)
      const save=str=>{const word=b.storeWord(str,f.ops);e.home('Learned '+word.name+'. Preview it in My moves.')}
      return menu('Name your move',f.note||shortening(describeWord({ops:f.ops}),132),[
        o('suggested',suggested,()=>save(suggested),'Check','Save move'),
        ...['Undertow','Afterimage','Firefly'].map((name,i)=>o('name-'+i,name,()=>save(name),'Bookmark')),
        o('custom','My own name',()=>e.write('Name move','',36,save),'PencilLine'),
        o('inspect','Check instructions',()=>e.go('rules',{word:{name:'New move',ops:f.ops}}),'ListChecks')
      ],{clip:f.clip,caption:'New move'})
    }
  }
}
