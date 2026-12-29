// No deadline. Every press advances one card. Store only a setting if the
// director explicitly adopts it. This is a starting suggestion, not a test.
export const paceCards=['Explore ideas','Protect details','See the original','Keep this shot','Play the film']

export function proposePace(times,steps,guard){
  if(!Array.isArray(times)||times.length!==paceCards.length||
      !times.every(t=>Number.isFinite(t)&&t>=0))throw Error('Finish the five cards first.')
  const sorted=[...times].sort((a,b)=>a-b)
  // Ignore a single long break. Leave 15% for recognition and at least
  // 250 ms beyond contact suppression before a second decision.
  const target=Math.max(guard+250,sorted.at(-2)*1.15)
  const choices=[...steps].sort((a,b)=>a-b)
  const step=choices.find(t=>t>=target)??choices.at(-1)
  return {step,limited:target>step,slower:choices.find(t=>t>step)??null}
}
