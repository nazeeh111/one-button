import {SelectionGate} from '../protocol/selection.js'
import {collection,loadCollection} from './session.js'
import {insist,readable,parseSelection,validRecipe,recipe} from '../protocol/rewrite.js'
export const storageKey='one-button.rewrites/1'

// A separate optional library. Never migrate the film editor, AAC profile,
// Mac settings, working text, spelling history or answer log.
export class Shelf {
  constructor(store=null){
    this.store=store
    this.recipes=[]
    this.protected=false
    this.original=null
    if(store){
      try{
        const raw=store.getItem(storageKey)
        if(raw!==null)this.recipes=loadCollection(raw)
        this.original=raw
      }catch{this.protected=true}
    }
  }
  update(raw){
    insist(!this.protected,'The existing library is protected.')
    const values=loadCollection(raw)
    insist(collection(values)===raw,'Invalid library.')
    if(this.store){
      try{
        insist(this.store.getItem(storageKey)===this.original,'Check the version in another tab.')
        this.store.setItem(storageKey,raw)
        insist(this.store.getItem(storageKey)===raw,'Storage check failed.')
        this.original=raw
      }catch{this.protected=true;throw Error('Could not verify this save. Check the library before continuing.')}
    }
    this.recipes=values
  }
  adding(r){
    insist(validRecipe(r)&&this.recipes.length<12,'Check the technique or make room in the library.')
    return collection([recipe(r.atoms),...this.recipes])
  }
}
export class Pad {
  constructor(first,shelf=new Shelf()){
    this.current=Object.freeze({...first})
    this.shelf=shelf
    this.version=0
    this.state={preferences:{step:1600,guard:280,boundary:220,cycles:2,extra:650,read:false,large:false,click:false}}
    this.past=[]
    this.future=[]
    this.gate=new SelectionGate({
      read:()=>({target:this,revision:this.version,start:0,text:this.current.text,editable:true,protected:false}),
      replace:(prior,after)=>{
        if(prior.revision!==this.version||prior.text!==this.current.text)return 'refused'
        this.set({name:this.current.name,text:after})
        return this.current.text===after?'confirmed':'uncertain'
      }
    })
  }
  set(next){
    insist(typeof next?.name==='string'&&readable(next.text),'Choose 1 to 4,096 ordinary text units.')
    if(this.current.text===next.text&&this.current.name===next.name)return
    this.past.push(this.current)
    if(this.past.length>32)this.past.shift()
    this.future=[]
    this.current=Object.freeze({text:next.text,name:next.name})
    this.version++
  }
  load(next){
    parseSelection(next.text)
    this.set(next)
  }
  move(backwards){
    const [source,target]=backwards?[this.past,this.future]:[this.future,this.past]
    if(!source.length)return false
    target.push(this.current)
    this.current=source.pop()
    this.version++
    return true
  }
  clear(next){
    this.gate.close()
    this.current=Object.freeze({...next})
    this.past=[]
    this.future=[]
    this.version++
  }
}
