// Stable wire identifiers for scope predicates. A saved scope is a *set* of
// possible meanings, not a guess about which one the person intended.
export const patternNames={
  all:'Every position',anchor:'Just this one',after:'From here on',before:'Through here',
  second:'Every other position',third:'Every third position',near:'Nearby positions',
  actor:'Same subject',place:'Same world',weather:'Same atmosphere',palette:'Same palette',
  action:'Same movement',size:'Same scale',light:'Same exposure',lens:'Same camera',
  curve:'Same rhythm',cut:'Same transition',seconds:'Same duration',
  either:'Same subject or world',both:'Same subject and world',pace:'Same pace'
}
export function validScope(value){
  return Array.isArray(value)&&value.length>0&&value.length<=Object.keys(patternNames).length&&
    new Set(value).size===value.length&&value.every(k=>typeof k==='string'&&Object.hasOwn(patternNames,k))
}
export function portableScope(value,kind){
  return validScope(value)&&(kind==='film'||value.every(key=>!['actor','place','weather','either','both'].includes(key)))
}
