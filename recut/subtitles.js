import {check} from './timing.js'
import {manifest,fps} from './reel.js'

function parseStamp(s){
  const parts=s.match(/^(?:(\d{2,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/)
  check(parts,'Use VTT or SRT timestamps with milliseconds.')
  return ((Number(parts[1]||0)*60+Number(parts[2]))*60+Number(parts[3]))*1000+Number(parts[4])
}
function stamp(ms){
  const digits=(n,w=2)=>String(n).padStart(w,'0')
  return digits(Math.floor(ms/3600000))+':'+digits(Math.floor(ms/60000)%60)+':'+digits(Math.floor(ms/1000)%60)+'.'+digits(ms%1000,3)
}
// Plain text only. Never interpret pasted cue text as HTML. Reject styling
// and time map headers rather than silently stripping important information.
export function readCues(raw){
  check(typeof raw==='string'&&raw.length<=500000&&!raw.includes('\0'),'Choose up to 500 KB of plain captions.')
  const blocks=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/)
  if(blocks[0]==='WEBVTT')blocks.shift()
  check(blocks.length>0&&blocks.length<=4000,'Choose between 1 and 4000 cues.')
  let last=0
  return blocks.map(block=>{
    const lines=block.split('\n')
    if(!lines[0].includes('-->'))lines.shift()
    const parts=lines.shift()?.match(/^(\S+)[ \t]+-->[ \t]+(\S+)[ \t]*$/)
    check(parts,'Use plain VTT or SRT without styling, offsets or cue settings.')
    const start=parseStamp(parts[1]),end=parseStamp(parts[2])
    const text=lines.join('\n')
    check(text.trim()&&text.length<=4096&&!text.includes('-->')&&!/[<>]/.test(text),
      'Use plain caption text without tags or arrows.')
    check(start>=last&&start<end,'Choose ordered cues with positive durations.')
    last=start
    return {start,end,text}
  })
}
export function retime(raw,s){
  const cues=readCues(raw),a=manifest(s),rate=fps(s.media)
  const at=f=>f*1000/rate
  const clips=[]
  for(const c of a.clips){
    const p=clips.at(-1)
    if(p&&p.end===c.start)p.end=c.end
    else clips.push({...c})
  }
  const used=new Set(),partial=new Set(),result=new Map()
  const clean=x=>x.replaceAll(/&(?!(?:amp|lt|gt|nbsp|lrm|rlm);)/g,'&amp;')
  clips.forEach(c=>{
    for(const [j,q] of cues.entries()){
      const left=Math.max(q.start,at(c.start)),right=Math.min(q.end,at(c.end))
      const start=Math.round(at(c.at)+left-at(c.start))
      const end=Math.round(at(c.at)+right-at(c.start))
      if(end<=start)continue
      used.add(j)
      if(left!==q.start||right!==q.end)partial.add(j)
      // A single cue that spans an excised passage is still continuous
      // in output time. Do not duplicate a caption at a jump cut.
      const before=result.get(j)
      if(before)before.end=end
      else result.set(j,{start,end,text:clean(q.text)})
    }
  })
  const lines=[...result.values()].map(q=>stamp(q.start)+' --> '+stamp(q.end)+'\n'+q.text+'\n\n')
  return {text:'WEBVTT\n\n'+lines.join(''),count:lines.length,trimmed:partial.size,omitted:cues.length-used.size}
}
