// Wording is a pure, local review over explicit alternatives. It does not
// authorize a clipboard write, speech, a file, or any downstream action.
import {offer,regular} from '../workshop/phrases.js'
import {exactKeys,integer,requireThat,range} from '../workshop/core.js'

const format='one-button.wording/1'
const receipt='one-button.wording-reading/1'
const chars=s=>[...s].length
export function printable(s,limit=160){
  return typeof s==='string'&&s.length<=2*limit&&chars(s)<=limit&&
    !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
}
export function wording(pairs){
  requireThat(Array.isArray(pairs)&&integer(pairs.length,1,129)&&
    range(pairs.length).every(i=>Array.isArray(pairs[i])&&pairs[i].length===2&&
      printable(pairs[i][0])&&printable(pairs[i][1])),'Supply up to 129 pairs of plain text')
  requireThat(pairs.filter(([a,b])=>a!==b).length<=64,'Choose at most 64 differences.')
  return {format,pairs:pairs.map(([a,b])=>[a,b])}
}
export function readWording(obj){
  requireThat(exactKeys(obj,['format','pairs'])&&obj.format===format,'Unknown wording packet.')
  return wording(obj.pairs)
}
// A deterministic word-token alignment. Spaces and punctuation are never
// discarded or inserted. Each column can reconstruct its exact source.
function tokenize(s){
  if(typeof Intl.Segmenter!=='function')return s?[s]:[]
  const groups=[]
  let previous=''
  for(const {segment:g} of new Intl.Segmenter('und',{granularity:'grapheme'}).segment(s)){
    const kind=/^[\p{L}\p{N}\p{M}]/u.test(g)?'letter':/^\s+$/u.test(g)?'space':''
    if(kind&&kind===previous)groups[groups.length-1]+=g
    else groups.push(g)
    previous=kind
  }
  return groups
}
export function align(a,b){
  requireThat(printable(a)&&printable(b),'Choose two short drafts.')
  const x=tokenize(a),y=tokenize(b)
  const m=x.length,n=y.length
  const length=range(m+1).map(()=>new Uint16Array(n+1))
  for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--){
    const weight=/^\s+$/u.test(x[i])?1:7
    length[i][j]=Math.max(length[i+1][j],length[i][j+1],x[i]===y[j]?length[i+1][j+1]+weight:0)
  }
  const out=[]
  let i=0,j=0,matched=null
  const add=(left,right,fixed)=>{
    if(fixed!==matched)out.push(['',''])
    matched=fixed
    out.at(-1)[0]+=left
    out.at(-1)[1]+=right
  }
  while(i<m||j<n){
    if(i<m&&j<n&&x[i]===y[j])add(x[i++],y[j++],true)
    else if(i<m&&(j===n||length[i+1][j]>=length[i][j+1]))add(x[i++],'',false)
    else add('',y[j++],false)
  }
  if(!out.length)out.push(['',''])
  // Very fragmented drafts can still be compared as one exact alternative.
  const split=out.length<=129&&out.filter(([l,r])=>l!==r).length<=64
  const value=wording(split?out:[[a,b]])
  requireThat(value.pairs.map(v=>v[0]).join('')===a&&value.pairs.map(v=>v[1]).join('')===b,'Alignment did not preserve the drafts')
  return value
}
export function exampleWording(){
  return wording([['I ','I '],['want','need'],[' to ',' to '],['walk','drive'],[' to the ',' to the '],['river','station'],
    [' with ',' with '],['you','everyone'],['. ','. '],['Today','Tomorrow'],['.','.']])
}
const side=(item,name)=>item[name==='0'?0:1]
export class Wording {
  constructor(request,{step=regular.step,extra=regular.extra,cost=500,single=false,fixed=false}={}){
    const local=readWording(request)
    requireThat(integer(step,800,12000)&&integer(extra,0,5000)&&integer(cost,0,3000)&&typeof single==='boolean'&&typeof fixed==='boolean','Invalid clock.')
    this.clock=Object.freeze({step,extra})
    this.cost=cost
    this.single=single
    this.fixed=fixed
    this.pairs=Object.freeze(local.pairs.map(a=>Object.freeze(a)))
    this.open=Object.freeze(this.pairs.flatMap(([l,r],i)=>l===r?[]:[i]))
    this.steps=[]
    this.plan=null
    this.generation=0
    this.rebuild()
  }
  rebuild(){
    this.generation++
    this.plan=null
    this.selected=this.pairs.map(([a,b])=>a===b?a:null)
    this.used=0;this.yes=2;this.no=1;this.credit=0;this.reading=this.clock.step
    for(const rec of this.steps){
      if(rec.mode==='custom'){
        this.selected[this.open[this.used++]]=rec.text
      }else{
        for(const b of rec.bits){
          const i=this.open[this.used++]
          this.selected[i]=side(this.pairs[i],b)
          if(b==='1')this.yes++
          else this.no++
        }
      }
      if(rec.mode==='menu'){
        this.credit=rec.credit;this.reading=rec.reading
      }
    }
  }
  get done(){return this.used===this.open.length}
  get before(){return this.pairs.map(v=>v[0]).join('')}
  get after(){return this.pairs.map(v=>v[1]).join('')}
  get text(){
    requireThat(this.done,'Every difference needs an explicit answer.')
    return this.selected.join('')
  }
  get preview(){return this.selected.map(v=>v===null?'〔…〕':v).join('')}
  get row(){return this.open[this.used]}
  caption(bits){
    return [...bits].map((v,i)=>side(this.pairs[this.open[this.used+i]],v)).join('')
  }
  choices(){
    if(this.done)return null
    if(this.plan)return this.plan
    // Avoid requiring a long passage and its alternatives to be read as a
    // single group. The limit uses actual lengths, never the proposed meaning.
    let total=0,depth=0
    for(const i of this.open.slice(this.used,this.used+(this.single||this.fixed?1:4))){
      total+=Math.max(...this.pairs[i].map(chars))
      if(total>70&&depth)break
      depth++
    }
    const query=bits=>{
      if(this.fixed)return {value:'0',prob:.5}
      const positives=(bits.match(/1/g)||[]).length
      const prob=(this.yes+positives)/(this.yes+this.no+bits.length)
      return {prob,value:prob>=.5?'1':'0'}
    }
    const plan=offer({depth,query,policy:'attention',credit:this.credit,clock:this.clock,reading:{cost:this.cost,balance:this.reading}})
    const width=Math.max(...plan.leaves.map(l=>l.bits.length))
    const lines=this.open.slice(this.used,this.used+width).map((index,i)=>Object.freeze({
      index,ordinal:this.used+i+1,original:this.pairs[index][0],alternative:this.pairs[index][1]
    }))
    return this.plan=Object.freeze({generation:this.generation,lines:Object.freeze(lines),leaves:Object.freeze(plan.leaves.map(v=>Object.freeze(v)))})
  }
  choose(token,generation){
    const plan=this.choices()
    requireThat(plan&&generation===this.generation,'Review the current alternatives first.')
    const leaf=plan.leaves.find(l=>l.bits===token)
    requireThat(leaf&&leaf.nextCredit>=0&&leaf.nextReading>=0,'Choose a displayed combination.')
    this.steps.push({mode:'menu',bits:token,credit:leaf.nextCredit,reading:leaf.nextReading})
    this.rebuild()
  }
  allRemaining(value,generation){
    requireThat(!this.done&&generation===this.generation&&['0','1'].includes(value),'No current choice')
    this.steps.push({mode:'rest',bits:value.repeat(this.open.length-this.used)})
    this.rebuild()
  }
  write(text,generation){
    requireThat(!this.done&&this.generation===generation&&printable(text),'Check the open wording.')
    this.steps.push({mode:'custom',text})
    this.rebuild()
  }
  undo(){
    if(!this.steps.length)return false
    this.steps.pop()
    this.rebuild()
    return true
  }
  result(){
    const text=this.text
    const rows=this.steps.map(s=>s.mode==='custom'?['custom',s.text]:[s.mode,s.bits])
    return {format:receipt,source:wording(this.pairs),options:{...this.clock,cost:this.cost,single:this.single,fixed:this.fixed},rows,text}
  }
}
export function verifyWording(request,report,options={}){
  const r=new Wording(request,options)
  requireThat(exactKeys(report,['format','source','options','rows','text'])&&report.format===receipt&&
    JSON.stringify(readWording(report.source).pairs)===JSON.stringify(r.pairs)&&
    exactKeys(report.options,['step','extra','cost','single','fixed'])&&report.options.step===r.clock.step&&report.options.extra===r.clock.extra&&
    report.options.cost===r.cost&&report.options.single===r.single&&report.options.fixed===r.fixed&&
    Array.isArray(report.rows)&&report.rows.length<=r.open.length,'Wrong review or changed wording.')
  for(const row of report.rows){
    requireThat(Array.isArray(row)&&row.length===2&&!r.done,'Malformed answer.')
    const [mode,token]=row
    if(mode==='custom')r.write(token,r.generation)
    else if(mode==='menu')r.choose(token,r.generation)
    else{
      requireThat(mode==='rest'&&typeof token==='string'&&token.length>0&&token===token[0].repeat(r.open.length-r.used),'Invalid remainder.')
      r.allRemaining(token[0],r.generation)
    }
  }
  requireThat(r.text===report.text,'The offered replies do not reproduce this text.')
  return r.text
}
