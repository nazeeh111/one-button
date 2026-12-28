import { rig,samples } from '../src/rig.js'
import { writeFileSync,mkdirSync } from 'node:fs'
import { intro } from '../src/domain.js'
const folder=process.argv[2]||'work'
mkdirSync(folder,{recursive:true})
const clip=intro().clips.at(-1)
writeFileSync(folder+'/motion.glb',rig(clip))
writeFileSync(folder+'/samples.json',JSON.stringify(samples(clip)))
