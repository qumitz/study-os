import {test} from 'node:test'
import assert from 'node:assert/strict'
import {additionalSubjects,planById,modules} from '../src/data/plan40.ts'

test('Plan 40 covers eight modules and preserves existing course IDs',()=>{
  assert.equal(modules.length,8)
  assert.equal(planById.size,35)
  assert.equal(additionalSubjects.length,31)
  const ids=new Set(['cad','secbasics','tesvt','pms',...additionalSubjects.map(s=>s.id)])
  assert.deepEqual(ids,new Set(planById.keys()))
  for(const row of planById.values()){
    const link=new URL(row.source)
    assert.equal(link.origin,'https://ripo.by')
    assert.ok(link.pathname.endsWith('.pdf'))
    assert.ok(row.hours>0)
  }
})

test('Each introductory unit has a connected map, quizzes and a report',()=>{
  const ids=new Set()
  for(const subject of additionalSubjects){
    assert.equal(subject.teacher,'')
    assert.equal(subject.topics.length,3)
    assert.equal(subject.practicalWorks[0].tasks.length,3)
    assert.deepEqual(subject.sections[0].topicIds,subject.topics.map(t=>t.id))
    subject.topics.forEach((t,i)=>{
      assert.deepEqual(t.prerequisites,i?[subject.topics[i-1].id]:[])
      assert.ok(t.synopsis.content.includes(subject.practicalWorks[0].tasks[i]))
      assert.ok(t.test.questions.length>=2)
      for(const entity of [t,t.test,...t.test.questions]){
        assert.ok(!ids.has(entity.id))
        ids.add(entity.id)
      }
      for(const q of t.test.questions){
        assert.equal(new Set(q.options).size,3)
        assert.ok(q.options[q.correctIndex] && q.explanation.length>15)
      }
    })
  }
})
