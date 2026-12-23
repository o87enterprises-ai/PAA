// Runs the real migrations in an in-process Postgres and checks who can see and change what.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const dir = new URL('../supabase/migrations/', import.meta.url)
const A = '00000000-0000-0000-0000-00000000000a'
const C = '00000000-0000-0000-0000-00000000000c'

test('database rules', async () => {
  const db = new PGlite()
  // minimal stand-ins for what Supabase provides
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select current_user::text $$;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (bucket_id text); alter table storage.objects enable row level security;
    grant usage on schema public, auth to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  for (const f of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(new URL(f, dir), 'utf8'))
  await db.exec(`insert into auth.users values ('${A}','a@x.test'), ('${C}','c@x.test'); update profiles set role='admin' where id='${A}'`)
  const as = (uid) => db.exec(`reset role; select set_config('test.uid','${uid}',false); set role ${uid ? 'authenticated' : 'anon'}`)
  const count = async (from) => (await db.query(`select * from ${from}`)).rows.length
  const denied = (sql) => assert.rejects(db.exec(sql), /row-level security|permission denied/, sql)

  // Owner keeps the books
  await as(A)
  await db.exec(`insert into expenses (spent_on,vendor,amount_cents) values ('2026-03-02','Staples',1250)`)
  await db.exec(`insert into income (received_on,kind,source,amount_cents) values ('2026-03-05','donation','Cash',5000)`)
  await db.exec(`insert into invoices (client_name,issued_on,items) values ('Fam','2026-03-01','[{"description":"IEP prep","quantity":1.5,"unit_cents":10000}]')`)
  assert.equal((await db.query('select total_cents from invoices')).rows[0].total_cents, 15000)
  await db.exec(`update invoices set status='paid', paid_on='2026-03-10'; update invoices set notes='again'`)
  assert.equal(await count('income where invoice_id is not null'), 1)
  const sum = (await db.query(`select * from books_summary('2026-01-01','2026-12-31')`)).rows
  assert.equal(sum.reduce((n, r) => n + (r.kind === 'expense' ? -1 : 1) * Number(r.total_cents), 0), 18750)
  await db.exec(`update invoices set status='void'`)
  assert.equal(await count('income where invoice_id is not null'), 0)

  // ...and publishes to the directory and library
  await db.exec(`insert into resources (name,category) values ('Line','crisis'), ('Pantry','basic_needs')`)
  await db.exec(`insert into content (title,audience,published,url) values
    ('Guide','members',true,null), ('Video','public',true,'https://youtu.be/abc'), ('Draft','public',false,null)`)
  await assert.rejects(db.exec(`insert into content (title,audience,url) values ('x','members','https://www.youtube.com/watch?v=a')`), /youtube_is_public/)
  await assert.rejects(db.exec(`insert into content (title,url) values ('x','javascript:alert(1)')`), /content_url_check/)
  await db.exec(`insert into content (title,url) values ('not youtube','https://example.com/youtube.com')`)

  // Visitor: crisis listings and public items only
  await as('')
  assert.equal(await count('resources'), 1)
  assert.equal(await count('content'), 1)
  assert.equal(await count('expenses'), 0)

  // Free account: whole directory and published library, nothing else
  await as(C)
  assert.equal(await count('resources'), 2)
  assert.equal(await count('content'), 2)
  for (const t of ['expenses', 'income', 'invoices']) assert.equal(await count(t), 0, t)
  assert.equal(await count(`books_summary('2026-01-01','2026-12-31')`), 0)
  assert.equal(await count('profiles'), 1)
  await denied(`insert into expenses (spent_on,vendor,amount_cents) values ('2026-01-01','x',1)`)
  await denied(`insert into resources (name,category) values ('spam','education')`)
  await denied(`insert into content (title) values ('spam')`)
  await denied(`update profiles set role='admin' where id='${C}'`)
  await denied(`update profiles set subscription_tier='pro' where id='${C}'`)

  // Messages: a family sees and writes only its own thread, and can't pose as the owner or rewrite history
  const say = (family, fromAdmin, body = 'hi') => `insert into messages (family_id,from_admin,body) values ('${family}',${fromAdmin},'${body}')`
  await db.exec(say(C, false))
  await denied(say(C, true))
  await denied(say(A, false))
  await denied(`update messages set body='changed'`)
  await denied(`delete from messages`)
  await denied(`insert into messages (family_id,body,created_at) values ('${C}','x','2000-01-01')`)
  await assert.rejects(db.exec(say(C, false, '   ')), /messages_body_check/)
  await as(A)
  await db.exec(say(C, true, 'reply'))
  await db.exec(`insert into sessions (title,starts_at,join_url,audience,published) values
    ('Class',now(),'https://zoom.example/j/1','members',true), ('Open',now(),null,'public',true), ('Draft',now(),null,'public',false)`)
  await assert.rejects(db.exec(`insert into sessions (title,starts_at,join_url) values ('x',now(),'https://youtube.com/live/abc')`), /session_youtube_is_public/)
  await as(C)
  assert.equal(await count('messages'), 2)
  assert.equal(await count('sessions'), 2)
  await denied(`insert into sessions (title,starts_at) values ('spam',now())`)
  for (let i = 0; i < 29; i++) await db.exec(say(C, false))
  await assert.rejects(db.exec(say(C, false)), /message_limit/)
  await as('')
  assert.equal(await count('messages'), 0)
  assert.equal(await count('sessions'), 1)})
