import {makeClip,copy} from './domain.js'

// A line drawn without dragging, pressure or hold duration. The same
// coordinates drive a constellation, two articulated fins and two wings.
export const stroke=[[4,4],[4,3],[5,3],[5,2],[6,2],[7,2],[7,3],[7,4],[6,4],[6,5],[5,5],[5,6],[4,6]]
export function lineFilm(){
  const shot=(style,options)=>makeClip({actor:'None',action:'Stay',ink:{style,points:copy(stroke)},...options})
  return {title:'A Question Takes Wing',kind:'film',clips:[
    shot('Star map',{place:'Fjords',palette:'Midnight',weather:'Stars',seconds:4,lens:'Push in',caption:'Where do questions go?'}),
    shot('Ribbon fish',{place:'Deep sea',palette:'Jade',weather:'Clear',seconds:5,size:'Immense',path:[[1,3],[3,5],[5,4],[6,2]],cut:'Dissolve'}),
    shot('Wings',{place:'Forest',palette:'Gold',weather:'Fireflies',seconds:4,lens:'Pull out',action:'Rise',cut:'Dissolve'}),
    shot('Wings',{place:'Beacon',palette:'Rose',weather:'Stars',seconds:5,action:'Float',actor:'Sky whale',cut:'Cut'}),
    shot('Star map',{place:'Orbit',palette:'Midnight',weather:'Stars',seconds:4,lens:'Pull out',cut:'Fade through black',caption:'I keep mine open.'})
  ]}
}
