// Both the visual studio and the experiment consume the same finite choices.
export function option(id,label,run,icon='ChevronRight',hint='',thumb=null) {
  return {id,label,run,icon,hint,thumb}
}
export function menu(title,note,items,extra={}) {
  return {title,note,items,...extra}
}
export function plural(n,unit) {
  return n+' '+unit+(n===1?'':'s')
}
export function shortening(str,n=34){
  return str.length<=n?str:str.slice(0,n-1).trimEnd()+'…'
}
export const icons={place:'Mountain',actor:'Fish',palette:'Palette',weather:'CloudMoon',action:'Move',size:'Scaling',light:'Sun',lens:'Camera',curve:'Spline',seconds:'Timer',cut:'Blend',path:'Route',caption:'Captions',ink:'PencilLine'}
