import {Archive} from './archive.js'
import {Editor} from './editor.js'
import {Conductor} from './conductor.js'
import {newWork,compiled} from './project.js'
import {integer,requireThat} from './core.js'
import {item,goBack} from './navigation.js'

// Only the bundled demonstration calls this path. No file, fragment, URL or
// user text can specify a trace. Simulated outputs have no external effects.
// The caller supplies a public step number, never a live state or its storage.
export function reconstruct(model,times,count=times.length,observe=()=>{}){
  requireThat(Array.isArray(times)&&integer(count,0,times.length)&&times.length<=2000,'Unknown recording')
  const archive=new Archive()
  archive.state.projects=[newWork()]
  const outputs=[]
  let clock=0
  const editor=new Editor(archive,model,{
    changed:page=>driver.open(page),movie:()=>true,
    save:(payload,done)=>{outputs.push(payload.kind);done('Captured test download.')}
  })
  const driver=new Conductor(editor,()=>clock)
  editor.home()
  observe(0,editor)
  for(let i=0;i<count;i++){
    const at=times[i]
    requireThat(Number.isSafeInteger(at)&&at>=clock&&at<=14400000,'Invalid time')
    while(driver.scan.running&&driver.scan.until<=at){
      clock=driver.scan.until;driver.tick()
    }
    clock=at
    const action=driver.press()
    requireThat(action.type===(i?'pick':'start')&&editor.page.title!=='Could not finish','Score cannot be reproduced at press '+(i+1))
    observe(i+1,editor)
  }
  requireThat(!archive.store&&archive.temporary,'Recordings must be isolated')
  return {editor,archive,outputs}
}
export function storyHome(e,data,watch,take){
  const again=()=>storyHome(e,data,watch,take)
  const n=data.times.length
  const work=data.film
  const begin=(i=0)=>e.edit(s=>{s.active=i;s.scene=0},()=>e.home(),'Your own temporary cut. Save an editable copy to keep it.')
  const review=at=>{
    const question=data.branch
    const next=at===question?'The first suggestion lights up. Try the opposite or choose an entirely new outcome.':'All later decisions are up to you.'
    const model=reconstruct(e.model,data.times,at)
    const current=model.editor.page
    const view={work:model.archive.project,index:model.archive.state.scene,...current.view,home:false}
    const duration=Math.round((data.times[at-1]||0)/1000)
    const stamp=Math.floor(duration/60)+' min '+duration%60+' s'
    e.show('After press '+at,current.title+' · '+stamp+' on the simulated scan. '+next,[
      item('take','Take the switch','Start your own temporary version',()=>take(at)),
      at>0&&item('previous','Previous press','',()=>review(at-1)),
      at<n&&item('next','Next press','',()=>review(at+1)),
      goBack(select,'Choose a different point')
    ],view)
  }
  const select=()=>e.show('Take the switch','Start on the exact screen the simulated director saw. Nothing from your other projects is touched.',[
    item('branch','Change the first disagreement','Before press '+(data.branch+1),()=>review(data.branch)),
    item('draw','Change the drawing','Use a different mark',()=>review(data.drawn)),
    item('learn','When the drawing becomes a rule','Inspect the exceptions',()=>review(data.learned)),
    item('print','On a fresh print','Take the technique somewhere else',()=>review(data.transfer)),
    item('pick','Any of the '+n+' presses','Choose the exact step',()=>e.number('Resume after a press','Choose zero for an empty project.',0,n,review,select)),
    goBack(again)
  ],{work,index:1})
  const v={work,index:1,summary:'Synthetic director · '+n+' switch presses · Sound on playback'}
  e.show('Ink Tide','A question mark becomes a film and a print. Every decision can be changed.',[
    item('play','Watch how it was made','52 s · Simulated switch replay',()=>watch(again)),
    item('film','Play the film','20 s · Includes sound',()=>e.effect('play',compiled(work),again)),
    item('branch','Take the switch','Resume at any recorded choice',select),
    item('direct','Edit the movie','Work in a temporary copy',()=>begin(0)),
    item('look','Open the print','Same technique, a different project',()=>begin(1),{work:data.print,index:0}),
    item('projects','Start empty','Begin with no scenes',()=>review(0))
  ],v)
}
