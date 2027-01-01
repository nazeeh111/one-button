import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {appendQuick,chooseSlot,currentIndex,evidence,forgetQuick,historySize,projectChange,quickChoice,quickText,readQuick} from '../protocol/quick.js'
import {QuickMenu} from '../protocol/quick-menu.js'
import {controlWords} from '../protocol/controls.js'
import {pageChoice,pageSchedule} from '../desktop/Browser/shortcut.js'

const trace=(...names)=>names.reduce(appendQuick,quickText([]))
const select=(session,...ids)=>ids.reduce((state,id)=>session.choose(id,state.serial),session.state)
const grid=Array.from({length:23},(_,i)=>'Other '+(i+1)).concat(['Piano · Mute'])
const observed=trace('Arm guitar','Mute guitar','Arm piano')
test('a demonstrated change can refer to a subject that was never muted',()=>{
  const v=pageChoice(observed,grid,1600)
  assert.equal(v.index,23)
  assert.equal(v.kind,'change')
  assert.match(v.reason,/arm → mute · keep piano/)
  assert.equal(v.slot,1)
  assert.equal(pageChoice(null,grid,1600),null)
  assert.equal(pageChoice(observed,grid.concat('MUTE piano'),1600),null)
  assert.equal(pageChoice(observed,grid.slice(0,22),1600),null)
  assert.equal(pageChoice(appendQuick(observed,'🌕'),grid,1600),null)
  assert.equal(pageChoice(forgetQuick(observed,1),grid,1600),null)
  assert.equal(appendQuick(null,'Arm guitar'),null)
  const raw=trace('Set speed Silver fir','Clear speed Silver fir','Orbit · Set speed')
  assert.equal(pageChoice(raw,[...grid,'Clear speed Orbit'],1600).index,24)
  assert.equal(pageChoice(raw,[...grid,'Clear Orbit'],1600),null)
  assert.equal(pageChoice(trace('A','B','C'),grid,1600),null)
  assert.equal(pageChoice(trace('Piano Mute','Mute Piano'),grid,1600).kind,'sequence')
})
test('teach with affirmative requests only and erase without joining a gap',()=>{
  const m=new QuickMenu()
  assert.equal(m.state.quick,null)
  assert.equal(m.state.items[0].id,'back')
  const first=m.state
  const start=select(m,'enable')
  assert.equal(start.quick,quickText([]))
  assert.deepEqual(start.effect,{kind:'close'})
  assert.throws(()=>m.choose('enable',first.serial))
  const raw=trace('Arm guitar','Rename piano','Mute guitar','Arm piano')
  const edit=new QuickMenu(raw)
  const before=select(edit,'choices','choice1','remove','back')
  assert.equal(before.quick,raw)
  const reduced=select(edit,'remove','forget')
  assert.equal(readQuick(reduced.quick)[1],null)
  assert.ok(!reduced.quick.includes('rename'))
  assert.equal(pageChoice(reduced.quick,grid,1600),null)
  assert.equal(select(edit,'stop','back').quick,reduced.quick)
  assert.equal(select(edit,'stop','forget').quick,null)
  const full=trace(...Array.from({length:19},(_,i)=>'Label '+i))
  assert.equal(readQuick(full).length,historySize)
  assert.deepEqual(readQuick(full)[0],['11','label'])
  const many=new QuickMenu(full)
  assert.deepEqual(select(many,'choices','set6','choice7').proposed,'18 · label')
  assert.throws(()=>forgetQuick(full,'1'))
  assert.throws(()=>quickText(Array(9).fill(['word'])))
  for(const broken of ['',null,'[]',full.replace('label','Label'),full.replace('choices','run'),full.replace('11','a b'),full+' '.repeat(11000)])assert.throws(()=>readQuick(broken))
})
test('substitutions require shared words, different roles and a remaining subject',()=>{
  const project=(...names)=>projectChange(...names.map(controlWords))
  assert.equal(project('Mute violin','Solo guitar','Mute guitar'),null)
  assert.equal(project('Mute guitar','Make guitar','Mute'),null)
  assert.equal(project('See tree','See red tree','See bird'),null)
  assert.equal(project('See tree','Hide tree','See hide bird'),null)
  assert.equal(project('See tree','Hide tree','See tree'),null)
  assert.deepEqual(project('حفظ ورد','لون ورد','حفظ قمر').result,controlWords('لون قمر'))
  const find=currentIndex(['Lock Pearl','Pearl Lock','★','Lock Sun'])
  assert.equal(find(controlWords('Lock Pearl')),-1)
  assert.equal(find(controlWords('Sun Lock')),3)
  const context=readQuick(trace('Shut','Play','Go','Shut','Play'))
  assert.ok(evidence(context,currentIndex(['Go'])).some(v=>v.depth===2&&v.index===0))
})
test('exact cost by enumeration of every offered slot and counterfactual path on short menus',()=>{
  let n=0
  for(const step of [800,1600,12000])for(let size=2;size<=10;size++){
    const {paths,slots}=pageSchedule(size,step)
    for(let pattern=1;pattern<2**Math.min(5,size);pattern++){
      const votes=Array.from({length:size},(_,index)=>({index,weight:(index+1)})).filter(v=>pattern&(1<<v.index))
      const sum=votes.reduce((v,x)=>v+x.weight,0)
      const mass=paths.map((_,i)=>sum+4*size*(votes.find(v=>v.index===i)?.weight||0))
      const baseline=paths.reduce((total,[,t],i)=>total+mass[i]*t,0)
      const candidates=[]
      for(const v of votes)for(let j=1;j<=slots.length;j++){
        const extra=slots[j-1]
        if(extra>=paths[v.index][1])continue
        const score=paths.reduce((total,[first,ms],i)=>{
          const after=i===v.index?extra:ms+(first>=j?step:0)
          return total+mass[i]*(after+500)
        },0)
        if(score<baseline)candidates.push({net:baseline-score,slot:j,index:v.index,scale:5*size*sum})
      }
      candidates.sort((a,b)=>b.net-a.net||b.slot-a.slot||a.index-b.index)
      assert.deepEqual(chooseSlot(paths,slots,step,votes),candidates[0]??null)
      n++
    }
  }
  assert.equal(n,633)
})
test('every original path survives an arbitrary wrong alias with at most one dwell of extra waiting',()=>{
  for(const step of [800,1100,1600,2200,3000,4500,6500,9000,12000])for(let n=1;n<=256;n++){
    const {slots,paths}=pageSchedule(n,step)
    assert.equal(paths.length,n)
    for(let slot=1;slot<=slots.length;slot++){
      for(const [g,ms] of paths){
        const first=500+(g?650+g*step:0)
        const extra=g>=slot?slots[g]-first:0
        assert.ok(extra===0||extra===step)
        assert.ok(ms>=first)
      }
    }
  }
  assert.throws(()=>chooseSlot([[0,500]],[2750],1600,[{index:1,weight:1}]))
  assert.throws(()=>quickChoice(observed,grid,[],[2750],1600))
})
test('never collapse an ellipsis or a symbol into permission to suggest a different command',()=>{
  const names=['Create Branch...', 'Delete Branch...', 'Create Tag...']
  const surface=label=>grid.slice(0,23).concat(label)
  const t=trace(...names)
  assert.equal(pageChoice(t,surface('Delete Tag'),1600),null)
  assert.equal(pageChoice(t,surface('Delete Tag…'),1600).index,23)
  assert.equal(pageChoice(t,surface('Delete Tag…').concat('Delete Tag'),1600),null)
  assert.equal(pageChoice(trace('Create Branch...','Delete Branch...','Create Tag'),surface('Delete Tag…'),1600),null)
  assert.equal(pageChoice(trace('Arm guitar','Mute guitar +','Arm piano'),surface('Mute piano -'),1600),null)
  assert.equal(pageChoice(trace('Arm guitar','Mute guitar +','Arm piano'),surface('Mute piano +'),1600).index,23)
  assert.equal(pageChoice(trace('Arm guitar','Mute guitar 🎹','Arm piano'),grid,1600),null)
  assert.equal(pageChoice(trace('Arm guitar','Mute guitar !!!','Arm piano'),grid,1600),null)
  assert.equal(pageChoice(trace('Show…','Hide…','Show app…'),surface('Hide app…'),1600),null)
  assert.equal(pageChoice(trace('Commit…','Sync…','Commit'),surface('Sync…'),1600),null)
})
