import {packProject} from './book.js'
import {captions,makeFile} from './export.js'
import {rig} from './rig.js'

export async function projectFiles(book){
  const project=book.project
  const files=[]
  const stem=project.kind==='message'?'Message':'Film'
  const shot=book.s.index+1
  const main=await makeFile('still',book)
  files.push(new File([main.blob],stem+'-frame-'+shot+'.png'))
  files.push(new File([packProject(project)],stem+'.onebutton.json'))
  files.push(new File([captions(project)],stem+'.vtt'))
  if(project.kind==='film'){
    // Only finite vocabulary values enter the table. Captions stay out of CSV.
    const rows=['Shot,World,Subject,Camera,Seconds',...project.clips.map((c,i)=>[i+1,c.place,c.actor,c.lens,c.seconds].join(','))]
    files.push(new File([rows.join('\n')+'\n'],'Shot-list.csv'))
    files.push(new File([rig(book.clip)],'Motion-'+shot+'.glb'))
  }else files.push(new File([project.clips.map(clip=>clip.caption).join('\n\n')+'\n'],'Message.txt'))
  return files
}
