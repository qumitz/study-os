import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

test('Study OS: isolated accounts, group checkpoints and journal', async () => {
  const db = new PGlite()
  const sql = async text => (await db.query(text)).rows
  const id = n => `00000000-0000-4000-8000-00000000000${n}`
  const login = async n => db.exec(`reset role; set role authenticated; set "request.jwt.claim.sub"='${id(n)}'`)
  const denied = async text => assert.rejects(sql(text), {code:'42501'})
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to authenticated;
      create function auth.uid() returns uuid language sql as
      $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create publication supabase_realtime;`)
    const schema = readFileSync(new URL('../supabase/schema.sql',import.meta.url),'utf8')
    await db.exec(schema)
    await db.exec(schema)
    for (let n=1;n<=5;n++) await sql(`insert into auth.users values('${id(n)}','test${n}@example.invalid','{"role":"admin"}')`)
    assert.equal((await sql("select * from profiles where role<>'student'")).length,0)
    await sql(`update profiles set role='admin',staff_verified=true where id='${id(5)}'`)
    await sql(`insert into site_state(id,data) values('global','{"groups":[{"name":"A","accessPassword":"test"},{"name":"B"}],"manualStudents":{"X":[]}}')`)
    await db.exec('set role anon')
    await denied('select * from profiles')
    await denied('select study_state()')
    await login(5)
    await sql(`select update_user_role_by_admin('${id(4)}','teacher')`)
    for (const n of [1,2,3]) {
      await login(n)
      await denied("select study_join('A','')")
      await sql(n===3 ? "select study_join('B','')" : "select study_join('A','test')")
      assert.equal((await sql('select * from profiles')).length,1)
      await denied("update profiles set staff_verified=true")
      await denied("select study_reset(1)")
      await denied("select study_checkpoints('{}')")
      assert.deepEqual(await sql('select * from site_state'),[])
      await sql(`insert into student_progress(user_id,subject_id,grades) values('${id(n)}','net','{"_dateGrades":{"a":10}}')`)
      assert.deepEqual(await sql("select grades from student_progress"),[{grades:{}}])
    }
    await login(1)
    await sql(`insert into practical_submissions(id,student_id,group_name,student_name,subject_id,subject_title,work_number,work_title)
      values('one','${id(1)}','A','Tester','net','Networks',1,'Report')`)
    await login(2)
    assert.equal((await sql('select * from practical_submissions')).length,0)
    await login(4)
    assert.equal((await sql('select * from student_progress')).length,3)
    await sql(`update student_progress set grades='{"_dateGrades":{"a":8}}' where user_id='${id(1)}'`)
    await sql("update practical_submissions set status='graded',grade=9")
    for(const group of ['A','B']) await sql(`select study_checkpoints('{"${group}_net":{"groupName":"${group}","subjectId":"net","completedTopicIds":["intro"],"targetTopicId":"${group}3"}}')`)
    for (const n of [1,2,3]) {
      await login(n)
      const [{doc}] = await sql('select study_state() doc')
      assert.equal(doc.groups[0].accessPassword,undefined)
      assert.equal(doc.manualStudents,undefined)
      assert.deepEqual(Object.keys(doc.groupCheckpoints),[n===3?'B_net':'A_net'])
      assert.equal(Object.values(doc.groupCheckpoints)[0].targetTopicId,n===3?'B3':'A3')
      const [{topic_statuses}] = await sql("select topic_statuses from student_progress")
      assert.deepEqual(topic_statuses,{intro:'completed',[n===3?'B3':'A3']:'in_progress'})
      await sql("update student_progress set grades='{}'")
      assert.deepEqual(await sql('select grades from student_progress'),[{grades:n===1?{_dateGrades:{a:8}}:{}}])
      if(n===1) assert.deepEqual(await sql('select grade from practical_submissions'),[{grade:9}])
    }
  } finally { await db.close() }
})
