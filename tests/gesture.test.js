import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bend,hasBend } from '../src/gesture.js'
import { makeClip,fields,validValue,copy,rng } from '../src/domain.js'
import { applyWord,legal } from '../src/language.js'
import { Book,packWord,parseImport } from '../src/book.js'
import { Editor } from '../src/editor.js'
import { samples } from '../src/rig.js'

const wave=[[1,2],[2,1],[3,2],[4,3],[5,2]]
const move={name:'A nod',ops:[{key:'path',how:'bend',value:wave}]}
test('a gesture changes a flight and a message in their own coordinate frames',()=>{
  const a=makeClip({path:[[1,4],[7,4]]})
  const b=makeClip({path:[[3,7],[3,1]],caption:'Exactly my words'})
  const left=applyWord(move,a).result
  const up=applyWord(move,b,'message').result
  assert.deepEqual(left.path,[[1,4],[2.5,3],[4,4],[5.5,5],[7,4]])
  assert.deepEqual(up.path,[[3,7],[2.4375,5.5],[3,4],[3.5625,2.5],[3,1]])
  assert.equal(up.caption,b.caption)
  assert.deepEqual(applyWord(move,b,'message',['path']).result,b)
  assert.deepEqual(parseImport(packWord(move)).word,move)
  const output=samples(up)
  assert.deepEqual(output.positions.slice(0,3),[-2,-3.375,0])
  assert.deepEqual(output.positions.slice(-3),[-2,3.375,0])
})
test('a border yields one global reduction, certified endpoints and a bounded path',()=>{
  const travel=makeClip({path:[[1,.5],[7,.5]]})
  const {path,gain}=bend(travel,wave)
  assert.equal(gain,.5);assert.deepEqual(path[1],[2.5,0]);assert.deepEqual(path[3],[5.5,1])
  const edge=makeClip({path:[[1,0],[7,0]]})
  assert.deepEqual(bend(edge,wave),{gain:0,path:edge.path})
  assert.equal(hasBend([[1,1],[2,2],[3,3]]),false)
  assert.equal(legal({key:'path',how:'bend',value:[]}),false)
  assert.equal(legal({key:'path',how:'bend',value:[[0,0],[2,1],[4,2]]}),false)
})
test('2,000 fresh gesture transfers keep path endpoints fixed inside the grid',()=>{
  const rand=rng(392968)
  const pts=()=>Array.from({length:3+Math.floor(rand()*22)},()=>[Math.floor(rand()*9),Math.floor(rand()*9)])
  for(let i=0;i<2000;i++){
    const clip=makeClip({path:pts()})
    const before=copy(clip)
    const {path,gain}=bend(clip,pts())
    assert.deepEqual(path[0],clip.path[0])
    assert.deepEqual(path.at(-1),clip.path.at(-1))
    assert.ok(validValue('path',path))
    assert.ok(gain>=0&&gain<=1)
    assert.deepEqual(clip,before)
  }
})
test('the route-preserving move can be taught and inspected entirely through the menu',()=>{
  const book=new Book(),e=new Editor(book)
  for(const id of ['words','draw','up','right','down','right','finish','gesture','save','name-0'])e.run(id)
  assert.equal(book.s.words[0].ops[0].how,'bend')
  e.run('quick')
  assert.equal(e.view().caption,'Preview')
  e.run('apply')
  assert.ok(book.clip.path.length>=3)
  e.run('undo')
  assert.deepEqual(book.clip.path,[])
})
