import {rule,revise,validRule} from './project.js'
import {requireThat} from './core.js'
import {validEvidence} from './revise.js'

// Preserve exactly the grounded statements, and none of the predicate's
// extrapolations. The condition "reverse" cannot supply a value by itself.
export function repliesOnly(previous,replies){
  requireThat(validRule(previous)&&validEvidence(replies),'Invalid reply record')
  let revised=rule(previous.name)
  let retained=0
  for(const [context,different] of replies) {
    const old=previous.law[context]
    if(old==='?')continue
    const value=different==='1'?(old==='1'?'0':'1'):old
    revised=revise(revised,context,value,'u')
    retained++
  }
  return {revised,retained,ungrounded:replies.length-retained}
}
