import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'

// Both protocol/groups.js and workshop/groups.js are required. Run the
// same lesson with the modules actually shipped in each standalone editor.
test('all Workshop editions can learn a group of beats and still spell by groups',()=>{
  for(const page of ['workshop','ink','name']){
    const html=readFileSync('docs/'+page+'.html','utf8')
    const source=html.match(/<script>('use strict'[\s\S]*?)\nOB\.mount\.mount\(/)[1]
    const script=new Script(source+'\n;OB')
    const ob=script.runInNewContext({structuredClone})
    const lesson=new ob['workshop/groups'].GroupLesson(ob.project.teachingExample(),0)
    const menu=lesson.choices(JSON.parse(readFileSync('workshop/model.json')),[],true,{step:1600,extra:650})
    const group=menu.leaves.find(l=>l.bits.length>1)
    assert.ok(group)
    lesson.chooseLeaf(group)
    assert.equal(lesson.answered,group.bits.length)
    lesson.undo()
    assert.equal(lesson.answered,0)
    assert.equal(ob.groups.lettersByGroup.length,4)
    assert.equal(ob.groups.signature('ink').length,3)
  }
})
