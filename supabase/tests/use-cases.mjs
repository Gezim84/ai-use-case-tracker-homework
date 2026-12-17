// Run with Node and @electric-sql/pglite installed. No hosted credentials required.
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const db = new PGlite()
const alice = '00000000-0000-4000-8000-000000000001'
const bob = '00000000-0000-4000-8000-000000000002'
const manager = '00000000-0000-4000-8000-000000000003'
const query = async sql => (await db.query(sql)).rows
const asUser = id => db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}';`)
const denied = sql => assert.rejects(query(sql), { code: '42501' })
try {
  // Stand in for the Supabase Auth objects on an empty local PostgreSQL database.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated, anon;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
  `)
  for (const name of ['20261214000100_employee_profiles','20261217000100_use_cases','20261217000200_manager_review']) {
    await db.exec(await readFile(new URL('../migrations/' + name + '.sql', import.meta.url), 'utf8'))
  }
  await db.exec(`
    insert into auth.users values ('${alice}', '{"role":"manager"}'), ('${bob}', '{}'), ('${manager}', '{}');
    update profiles set role = 'manager' where id = '${manager}';
    set role anon;
  `)
  await denied('select * from use_cases')
  await denied("select review_use_case(null, 'In use', null)")
  await db.exec('reset role')
  await asUser(alice)
  assert.deepEqual(await query('select role from profiles'), [{role:'employee'}])
  await denied("update profiles set role = 'manager'")
  const departments = await query('select id from departments')
  assert.equal(departments.length, 3)
  const insert = (extra = '', value = '', hours = 2) =>
    `insert into use_cases(title, problem, ai_tool, department_id, hours_saved_per_week${extra})
     values ('Reports','Slow','ChatGPT','${departments[0].id}',${hours}${value}) returning *`
  await denied(insert(',user_id', `,'${bob}'`))
  await denied(insert(',status', ",'In use'"))
  await denied(insert(',manager_comment', ",'Approved'"))
  await assert.rejects(query(insert('', '', -1)), {code:'23514'})
  const [row] = await query(insert())
  assert.equal(row.user_id, alice)
  assert.equal(row.status, 'Idea')
  assert.equal(row.manager_comment, null)
  await denied("update use_cases set status = 'Testing'")
  await denied("update use_cases set manager_comment = 'Approved'")
  await denied(`update use_cases set user_id = '${bob}'`)
  const [edit] = await query("update use_cases set title = 'Weekly' returning *")
  assert.equal(edit.title, 'Weekly')
  assert.ok(edit.updated_at > row.updated_at)
  const review = `select review_use_case('${row.id}', 'In use', 'OK')`
  await denied(review)
  await asUser(bob)
  await denied(review)
  assert.deepEqual(await query('select * from use_cases'), [])
  assert.deepEqual(await query("update use_cases set title = 'Other' returning id"), [])
  assert.deepEqual(await query('delete from use_cases returning id'), [])
  await query(insert())
  await asUser(manager)
  assert.equal((await query('select * from use_cases join profiles on profiles.id = user_id')).length, 2)
  assert.deepEqual(await query("update use_cases set title = 'Changed' returning id"), [])
  assert.deepEqual(await query('delete from use_cases returning id'), [])
  await assert.rejects(query(`select review_use_case('${row.id}', 'invalid', null)`), {code:'22023'})
  await query(review)
  await query(insert())
  assert.equal((await query('delete from use_cases returning id')).length, 1)
  await asUser(alice)
  assert.deepEqual(await query('select status, manager_comment from use_cases'), [{status:'In use',manager_comment:'OK'}])
  assert.equal((await query('delete from use_cases returning id')).length, 1)
  console.log('Passed anonymous, employee, and manager checks')
} finally {
  await db.close()
}
