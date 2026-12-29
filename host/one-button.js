#!/usr/bin/env node
import {readFileSync} from 'node:fs'
import {check,propose,parsePacket} from '../protocol/review.js'
import {emptyPolicy,fileRule} from '../protocol/files.js'
import {examine,publish,retract,deliveryPreview} from './filesystem.js'

const help=String.raw`One Button · Local handoff host

  node host/one-button.js request [options] -- FILE ...
  node host/one-button.js propose REQUEST.json [--route F001=Writing]
  node host/one-button.js preview [--out FOLDER] [--for publish|retract] [options] -- FILE ...
  node host/one-button.js publish --out FOLDER --confirm LOCAL_ID [options] -- FILE ...
  node host/one-button.js retract --out FOLDER --confirm LOCAL_ID [options] -- FILE ...

Options before the double dash
  --omit-token draft       Exclude whole words from names
  --omit-extension txt     Exclude all files of a particular extension
  --dedupe                 Keep first eligible name per unique content
  --proposal PATH          Use an externally generated proposal
  --choose F001=Omit       Resolve an effect locally, repeat for each difference

Request output may contain filenames. Review before sharing. No file contents are sent.
An external program should receive only the request, never the confirm step or a shell.
Preview with --out prints the absolute destination and a confirmation ID for that action.
Publishing only creates a new archive and its receipt. Retraction moves an unchanged
archive to a .retracted name in the same folder. Keep that folder private and stable.`
const args=process.argv.slice(2)
const command=args.shift()
const packet=path=>parsePacket(readFileSync(path,'utf8'))
const emit=obj=>process.stdout.write(JSON.stringify(obj,null,2)+'\n')
function choice(text){
  check(/^[A-Za-z0-9_.-]+=[A-Za-z0-9_.-]+$/.test(text),'Expected an identifier and a value joined with =')
  return text.split('=')
}
async function main(){
  if(!command||['help','--help','-h'].includes(command)){console.log(help);return}
  if(command==='propose'){
    const req=packet(args.shift()),routes=new Map()
    while(args.length){
      check(args.shift()==='--route','Only --route is accepted here.')
      const [key,value]=choice(args.shift())
      check(!routes.has(key)&&req.cases.some(r=>r.id===key),'Unknown or repeated item.')
      routes.set(key,value)
    }
    emit(propose(req,r=>routes.get(r.id)||r.expected))
    return
  }
  check(['request','preview','publish','retract'].includes(command),'Unknown command. Use --help.')
  const rules=emptyPolicy(),answers=[]
  let destination,proposal,confirmation,verb
  const seen=new Set()
  while(args.length&&args[0]!=='--'){
    const flag=args.shift()
    if(!['--choose','--omit-token','--omit-extension'].includes(flag)){
      check(!seen.has(flag),'Repeated option '+flag+'.')
      seen.add(flag)
    }
    if(flag==='--dedupe'){rules.dedupe=true;continue}
    const value=args.shift()
    check(value&&value!=='--','Missing option value.')
    if(flag==='--out')destination=value
    else if(flag==='--for')verb=value
    else if(flag==='--confirm')confirmation=value
    else if(flag==='--choose')answers.push(choice(value))
    else if(flag==='--proposal')proposal=packet(value)
    else if(['--omit-token','--omit-extension'].includes(flag)){
      const rule={match:flag.slice(7),value:value.toLowerCase()}
      check(fileRule(rule),'Invalid exclusion.')
      rules.rules.push(rule)
    }else throw Error('Unknown option. Use --help.')
  }
  check(args.shift()==='--'&&args.length,'Select individual files after --.')
  check(!verb||command==='preview'&&destination&&['publish','retract'].includes(verb),'Use --for publish or --for retract with preview --out FOLDER.')
  check(!confirmation||command==='publish'||command==='retract','Only publish and retract take a confirmation.')
  check(command!=='request'||!destination,'Request does not take a destination.')
  const {request,items,plan,pref}=await examine(args,{rules,proposal,answers})
  if(command==='request'){
    check(!proposal&&!answers.length,'Request uses local rules only.')
    emit(request)
    return
  }
  if(command==='preview'){
    const local=destination&&plan?await deliveryPreview(args,destination,pref,plan,verb||'publish'):undefined
    emit({items,unresolved:items.filter(row=>row.lane===null).map(row=>row.id),effect:plan?.effect||null,local})
    return
  }
  check(destination&&confirmation&&plan,'Use preview --out first. Supply the exact local confirmation for this action.')
  emit(await (command==='publish'?publish:retract)(args,destination,pref,plan,confirmation))
}
main().catch(err=>{console.error(err.message);process.exitCode=1})
