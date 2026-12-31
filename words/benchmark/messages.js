// All targets belong to the driver. The live Station receives only a menu
// selection from the displayed clock. Inspect the final exact result.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {Pad} from '../../rewrite/pad.js'
import {Station} from '../../rewrite/station.js'
import {demonstrations} from '../../rewrite/session.js'
import {Conductor} from '../../workshop/conductor.js'
import {spans} from '../../protocol/utterance.js'
import {pairChoices} from '../scope.js'

const groupsEnabled=process.argv.includes('--groups')
const revised=groupsEnabled||process.argv.includes('--repairs')
const scripts=[
  ['direction','blue sky, blue sea, blue moon','gold sky, gold sea, blue moon','gray sky, gray sea, blue moon','gold sky, gold sea, blue moon','gold sky, blue sea, gold moon','gray sky, gold sea, blue moon','let the moth fly.'],
  ['conversation','more time, more light, more space','less time, less light, more space','extra time, extra light, more space','less time, less light, more space','less time, more light, less space','extra time, less light, more space','i want to go home.'],
  ['code','mix(red, red, red)','mix(hue, red, hue)','mix(val, red, val)','mix(hue, red, hue)','mix(hue, hue, red)','mix(val, hue, red)','print(hello)']
]
class Writer{
  constructor(){
    this.pad=new Pad(demonstrations[0])
    this.time=0
    this.editor=new Station(this.pad,{repairs:revised,groupsEnabled,changed:p=>this.scan.open(p)})
    this.scan=new Conductor(this.editor,()=>this.time)
    this.editor.home()
    this.log=[]
    assert.equal(this.scan.press().type,'start')
    this.log.push(['wake',0,0,false,0])
  }
  get page(){return this.scan.page}
  get f(){return this.page.view.message}
  has(id){return this.page.items.some(r=>r.id===id)}
  go(...ids){
    for(const id of ids){
      const items=this.page.items
      const i=items.findIndex(r=>r.id===id)
      const review=!!this.page.view.review
      assert.ok(i>=0,'Not offered '+id+' in '+this.page.title+' among '+items.map(v=>v.id))
      const scan=this.scan.scan
      assert.equal(scan.index,0)
      for(let j=0;j<i;j++){this.time=scan.until;assert.ok(this.scan.tick(this.time))}
      assert.equal(items[scan.index].id,id)
      this.time=Math.round((scan.start+scan.until)/2)
      this.log.push([id,scan.index,items.length,review,this.time])
      assert.equal(this.scan.press().type,'pick')
    }
  }
  write(text){
    const alphabet=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
    for(const c of text){
      if(c===' ')this.go('space')
      else if('()'.includes(c))this.go('more','symbols','set0','set3','char'+(c==='('?3:4))
      else{
        const i=alphabet.findIndex(g=>g.includes(c))
        assert.ok(i>=0,'missing letter '+c)
        this.go('letters'+i,'char'+alphabet[i].indexOf(c))
      }
    }
    this.go('done')
  }
  position(k,value,target,together){
    const parts=this.f.parts
    assert.ok(k%2===1)
    this.go('change','at'+k)
    const choice=this.page.items.find(x=>x.id.startsWith('value')&&x.label===value)
    if(choice)this.go(choice.id)
    else if(parts.some((w,i)=>i%2&&w===value)){
      this.go('borrow')
      const offered=this.page.items.find(o=>o.label===value)
      assert.ok(offered)
      this.go(offered.id)
    }else{
      this.go('spell')
      this.write(value)
    }
    if(this.f.key==='scope'){
      const matches=parts.flatMap((w,i)=>w===parts[k]&&i%2&&i!==k?[i]:[])
      const mask=matches.map(i=>together&&target[i]===value?'1':'0').join('')
      const proposal=matches.map(i=>this.f.selected.includes(i)?'1':'0').join('')
      if(mask===proposal)this.go('suggested')
      else if(!mask.includes('1'))this.go('only')
      else if(!mask.includes('0'))this.go('all')
      else if(this.has('one')&&[...mask].filter((v,i)=>v!==proposal[i]).length===1){
        this.go('one','flip'+[...mask].findIndex((v,i)=>v!==proposal[i]))
      }else{
        this.go('choose')
        for(let j=0;j<mask.length;j+=2){
          const position=pairChoices(proposal.slice(j,j+2)).indexOf(mask.slice(j,j+2))
          assert.ok(position>=0)
          this.go('pair'+position)
        }
      }
    }
    assert.equal(this.f.parts[k],value)
  }
  send(policy,task,index){
    const target=task[index]
    const first=this.log.length===1?0:this.log.length,prior=this.time
    this.go('words')
    const saved=policy!=='spell'
    const editable=policy==='one'||policy==='together'
    if(index===3&&saved){
      if(editable)this.go('saved','saved0','examples','example1','use')
      else this.go('saved','saved0','use')
    }else if(editable&&index>0&&index<6){
      this.go('saved','saved0','use')
      const wanted=spans(target)
      assert.equal(wanted.length,this.f.parts.length)
      for(let k=0;k<wanted.length;k++)if(this.f.parts[k]!==wanted[k])this.position(k,wanted[k],wanted,policy==='together')
    }else{
      this.go('new')
      this.write(target)
    }
    assert.equal(this.f.proposed,target)
    if(saved&&index<2)this.go('remember','confirm')
    const finish=this.log.length
    this.go('use','read')
    let seen=''
    for(;;){
      seen+=this.f.proposed.replaceAll('␣',' ')
      if(!this.has('next'))break
      this.go('next')
    }
    assert.equal(seen,target)
    this.go('back','confirm','confirm')
    assert.equal(this.pad.current.text,target)
    assert.equal(this.page.view.home,true)
    const steps=this.log.slice(first)
    const loaded=steps.reduce((n,[,,size])=>n+500*Math.max(size-2,0),0)
    return {policy,index,target,prior,ms:this.time-prior,presses:steps.length,loaded,finish:finish-first,
      examples:this.editor.messageShelf.library.flatMap(f=>f.rows).length,steps}
  }
}
const all=[]
for(const [name,...targets] of scripts){
  const rows={}
  for(const method of ['spell','recall','one','together']){
    const actor=new Writer()
    const data=targets.map((_,j)=>({name,...actor.send(method,targets,j)}))
    rows[method]=data;all.push(...data)
  }
  // A strong board paid for and configured by an oracle, with both saved
  // examples and perfect linking. Use real spelling and terminal menus
  // from this same clock. Each lookup, position or link costs one first slot.
  const entered=s=>{
    const a=new Writer()
    a.go('words','new')
    const start=a.log.length,time=a.time
    a.write(s)
    return [a.log.length-start,a.time-time]
  }
  let cumulative=0
  for(const [i,v] of rows.spell.entries()){
    const last=v.steps.slice(v.finish)
    const lastTime=last.at(-1)[4]-v.steps[v.finish-1][4]
    let picks=i===0?3:2,ms=2250 // first message includes one zero-time wake
    const add=([n,cost])=>{picks+=n;ms+=cost}
    const start=spans(targets[0]),contrast=spans(targets[1])
    if(i===6)add(entered(v.target))
    else if(i!==0&&i!==1&&i!==3){
      const needed=new Set(spans(v.target).filter((w,j)=>start[j]!==w))
      for(const w of needed){
        add([2,2250])
        add(contrast.includes(w)?[1,1125]:entered(w))
      }
    }
    const sample={name,policy:'configured',index:i,target:v.target,prior:cumulative,presses:picks+last.length,ms:ms+lastTime}
    cumulative+=sample.ms
    all.push(sample)
  }
}
const bytes=all.map(o=>JSON.stringify(o)+'\n').join('')
const path=new URL(groupsEnabled?'current.jsonl':revised?'updated.jsonl':'messages.jsonl',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(path,bytes,{flag:'wx'})
else assert.equal(readFileSync(path,'utf8'),bytes,'message trace drift')
for(const name of scripts.map(row=>row[0]))for(const policy of ['spell','recall','one','together','configured']){
  const seq=all.filter(v=>v.name===name&&v.policy===policy)
  const totals=key=>seq.reduce((n,v)=>n+v[key],0)
  console.log(name,policy,totals('presses'),totals('ms'),policy==='configured'?'modeled':totals('ms')+totals('loaded'))
}
