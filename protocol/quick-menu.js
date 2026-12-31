import {ChoiceMenu,row,back} from './choice.js'
import {quickText,readQuick,forgetQuick} from './quick.js'

export class QuickMenu extends ChoiceMenu {
  constructor(raw=null){
    super(['close'])
    this.raw=raw
    this.home()
  }
  get state(){
    return {...super.state,quick:this.raw}
  }
  screen(key,title,note,items,proposed='',review=false){
    this.prompt={key,title,note,original:'',proposed,review,emphasis:'',line:0,maximum:1}
    this.items=items.filter(Boolean)
    this.serial++
  }
  end(){this.emit({kind:'close'},()=>this.home())}
  home(){
    const exit=()=>this.end()
    if(this.raw===null){
      this.screen('consent','Enable Quick choice?',
        'Keep words from up to eight approved controls in this session. When you list actions, one suggestion can appear after the first group. Every action still needs review.',[
        back(exit,'Cancel'),row('enable','Enable','Only until disconnect',()=>{
          this.raw=quickText([]);exit()
        })
      ],'',true)
      return
    }
    const again=()=>this.home()
    const items=readQuick(this.raw).flatMap((words,i)=>{
      if(!words)return []
      const text=words.join(' · '),chars=[...text]
      const show=start=>{
        const here=()=>show(start)
        this.screen('memory','Choice '+(i+1),'Only these normalized words are retained. Gaps separate examples.',[
          start+40<chars.length&&row('next','Next part','',()=>show(start+40)),
          start>0&&row('previous','Previous part','',()=>show(start-40)),
          row('remove','Forget this choice','Review first',()=>{
            this.screen('remove','Forget choice '+(i+1)+'?','Its neighbors will stay separate.',[
              back(here,'Cancel'),row('forget','Forget permanently','',()=>{
                this.raw=forgetQuick(this.raw,i);again()
              })
            ],text,true)
          }),back(again)
        ],chars.slice(start,start+40).join(''))
      }
      return [row('choice'+i,(i+1)+' · '+(chars.length>29?chars.slice(0,28).join('')+'…':text),'Inspect or forget',()=>show(0))]
    })
    const off=()=>this.screen('stop','Stop Quick choice?','Forget all recent choices and stop keeping new ones.',[
      back(again,'Cancel'),row('forget','Stop and forget','',()=>{this.raw=null;exit()})
    ],'',true)
    this.screen('active','Quick choice is on','Choose an entry to inspect. Waiting or canceling never teaches. This session ends when you disconnect.',[
      row('stop','Stop and forget','Review first',off),
      items.length&&row('choices','Recent choices',String(items.length)+' in this session',()=>{
        this.list('Recent choices','Choose one to inspect or forget.',items,again)
      }),row('exit','Close','',exit)
    ])
  }
  page(key,title,note,items){this.screen(key,title,note,items)}
}
