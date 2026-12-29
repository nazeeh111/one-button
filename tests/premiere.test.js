import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {screening,editScreening,opening} from '../src/short.js'
import {Book,packLibrary,parseImport,packWord,packProject} from '../src/book.js'
import {applyWord} from '../src/language.js'
import {secondsOf,validProject} from '../src/domain.js'

test('one switch decision gives two actual films from the same seven-shot demonstration',()=>{
  const a=screening('whale'),b=screening('moth')
  assert.deepEqual(a.project.clips.slice(0,10),b.project.clips.slice(0,10))
  assert.equal(a.marks.map(Number).join(''),'010100101010')
  assert.equal(b.marks.map(Number).join(''),'010100101001')
  assert.equal(a.word.rhythm,'0101001')
  assert.equal(b.word.rhythm,'01010')
  assert.throws(()=>screening(''))
  for(const cut of [a,b]){
    const {project,source,word,marks}=cut
    assert(validProject(project)&&validProject(source))
    assert.equal(secondsOf(project),38)
    assert.equal(marks.slice(0,7).map(Number).join(''),opening)
    for(let i=0;i<12;i++){
      const original=source.clips[i]
      assert.equal(project.clips[i].caption,original.caption)
      assert.deepEqual(project.clips[i],marks[i]?applyWord(word,original).result:original)
    }
    assert.deepEqual(parseImport(packProject(project)).project,project)
    assert.deepEqual(parseImport(packWord(word)).word,word)
  }
})
test('the edit handoff uses a temporary book with an undoable cut and portable word',()=>{
  for(const who of ['moth','whale']){
    const b=new Book()
    const {word,source,project}=screening(who)
    editScreening(b,who)
    assert.deepEqual(b.project,project)
    assert.equal(b.storage,null)
    assert.deepEqual(b.s.words,[word])
    const library=parseImport(packLibrary(b.s)).library
    assert.deepEqual(library.projects.at(-1),project)
    assert.deepEqual(library.words,[word])
    b.undo()
    assert.deepEqual(b.project,source)
    b.undo(true)
    assert.deepEqual(b.project,project)
  }
  const store={getItem:()=>null,setItem:()=>assert.fail('unexpected write')}
  assert.throws(()=>editScreening(new Book(store),'moth'),/temporary/)
})
test('a standalone screening boots only on its own page and contains the editor',()=>{
  const app=readFileSync('docs/index.html','utf8'),short=readFileSync('docs/eleven.html','utf8')
  assert(short.includes('<html data-premiere lang="en"'))
  assert(!app.includes('<html data-premiere'))
  assert(short.includes('Edit my film'))
  assert(short.endsWith(app.slice(app.indexOf('<body>'))))
  assert(!short.includes('<script src='))
})

test('both distributed endings and the two transferable moves are byte-for-byte reproducible',()=>{
  for(const ending of ['whale','moth']){
    const {word,project}=screening(ending)
    assert.equal(readFileSync('demo/eleven-'+ending+'.onebutton.json','utf8'),packProject(project)+'\n')
    assert.equal(readFileSync('demo/first-light-'+ending+'.move.json','utf8'),packWord(word)+'\n')
  }
})
