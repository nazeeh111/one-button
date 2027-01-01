// One synchronous data port. The Mac loads this function from its bundled
// source and passes inputs as JSON arguments. User data never becomes code.
import {QuickMenu} from '../protocol/quick-menu.js'
import {quickChoice,appendQuick} from '../protocol/quick.js'
import {ToolBook,ToolSession} from '../protocol/tool-session.js'
import {PassageSession} from '../words/passage.js'
import {WordSession} from '../words/messages.js'
import {readMessages,messages} from '../protocol/utterance.js'
import {Session,collection,loadCollection,demonstrations} from './session.js'
import {describeAtom} from '../protocol/rewrite.js'
export function createReader(){
  let session=null
  return raw=>{
    try{
      if(typeof raw!=='string'||raw.length>620000)throw Error('Bad packet')
      const m=JSON.parse(raw)
      if(m.op==='clear'){session=null;return '{"ok":true}'}
      if(m.op==='messages')return JSON.stringify({ok:true,library:messages(readMessages(m.library))})
      if(m.op==='canonical')return JSON.stringify({ok:true,library:collection(loadCollection(m.library))})
      if(m.op==='catalog'){
        const saved=loadCollection(m.library)
        return JSON.stringify({ok:true,catalog:saved.map(r=>r.atoms.map(describeAtom))})
      }
      if(m.op==='remove'){
        const saved=loadCollection(m.library)
        if(!Number.isInteger(m.index)||m.index<0||m.index>=saved.length)throw Error('Missing entry')
        return JSON.stringify({ok:true,library:collection(saved.filter((_,i)=>i!==m.index))})
      }
      if(m.op==='sample')return JSON.stringify({ok:true,text:demonstrations[0].text})
      if(m.op==='hint')return JSON.stringify({ok:true,hint:quickChoice(m.quick,m.labels,m.paths,m.slots,m.step,m.earliest)})
      if(m.op==='observed')return JSON.stringify({ok:true,quick:appendQuick(m.quick,m.label)})
      if(m.op==='quick'){
        session=null
        session=new QuickMenu(m.quick??null)
      }else if(m.op==='tools'){
        session=null
        session=new ToolSession(m.labels,{book:new ToolBook(m.library??null),partial:m.partial===true})
      }else if(m.op==='passage'){
        session=null
        session=new PassageSession(m.text)
      }else if(m.op==='words'){
        session=null
        session=new WordSession({source:m.text,library:readMessages(m.library),destination:m.writing?'the writing draft':'',
          temporary:m.temporary===true,protected:m.protected===true,voice:m.voice===true,portable:false})
      }else if(m.op==='open'){
        session=null
        const library=loadCollection(m.library)
        session=new Session(m.text,{library,step:m.step,mode:m.mode,exports:false})
      }else if(m.op==='select')session.choose(m.id,m.serial)
      else if(m.op==='finish')session.resume(m.serial,m.ok)
      else throw Error('Unsupported call')
      return JSON.stringify({ok:true,frame:session.state})
    }catch{
      // Error messages from a parser can include private source material.
      session=null
      return '{"ok":false}'
    }
  }
}
