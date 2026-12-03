import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createTestDatabase } from './test-database.mjs'

let db
let revealedRevue
let unrevealedRevue
let hiddenRevue
let unscheduledRevue
let scheduledRevealRevue
let editor
let member
let other

async function as(role, userId, run) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ''])
  await db.exec(`set role ${role}`)
  try {
    return await run()
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)")
  }
}

before(async () => {
  ;({ db } = await createTestDatabase())
  const users = await db.query(`
    insert into auth.users (email, raw_app_meta_data)
    values ('editor@example.test', '{}'), ('member@example.test', '{}'), ('other@example.test', '{}')
    returning id
  `)
  ;[editor, member, other] = users.rows.map((row) => row.id)
  await db.query(`update public.profiles set role = 'editor' where id = $1`, [editor])
  const revues = await db.query(`
    insert into public.revues (year, slug, visible_from, name_reveal_at) values
      (2025, 'published', now() - interval '1 day', now() - interval '1 day'),
      (2026, 'unrevealed', now() - interval '1 day', null),
      (2027, 'hidden', now() + interval '1 day', now() + interval '1 day'),
      (2028, 'unscheduled', null, null),
      (2029, 'scheduled-reveal', now() - interval '1 day', now() + interval '1 day')
    returning id
  `)
  ;[revealedRevue, unrevealedRevue, hiddenRevue, unscheduledRevue, scheduledRevealRevue] = revues.rows.map((row) => row.id)
  await db.query(`
    insert into public.revue_leaders (revue_id, name, role, sort_order) values
      ($1, 'Testperson', 'Revysjef', 1), ($2, 'Synlig leder', 'Revysjef', 1),
      ($3, 'Skjult leder', 'Revysjef', 1), ($4, 'Upublisert leder', 'Revysjef', 1),
      ($5, 'Synlig fremtidig leder', 'Revysjef', 1)
  `, [revealedRevue, unrevealedRevue, hiddenRevue, unscheduledRevue, scheduledRevealRevue])
  await db.query(`insert into public.revue_details (revue_id, name) values ($1, 'Hemmelig tema'), ($2, 'Annet hemmelig tema')`, [unrevealedRevue, scheduledRevealRevue])
})

after(async () => { await db?.close() })

test('anonymous visitors see leaders of visible revues before the name is revealed', async () => {
  await as('anon', null, async () => {
    const rows = (await db.query('select name from public.revue_leaders order by name')).rows
    assert.deepEqual(rows.map((row) => row.name), ['Synlig fremtidig leder', 'Synlig leder', 'Testperson'])
    const details = await db.query('select name from public.revue_details')
    assert.equal(details.rows.length, 0)
    await assert.rejects(db.query(
      `insert into public.revue_leaders (revue_id, name, role) values ($1, 'Uvedkommende', 'Revysjef')`,
      [revealedRevue],
    ))
  })
})

test('ordinary signed-in users cannot see hidden leaders or edit leaders', async () => {
  for (const user of [member, other]) {
    await as('authenticated', user, async () => {
      const rows = (await db.query('select name from public.revue_leaders order by name')).rows
      assert.deepEqual(rows.map((row) => row.name), ['Synlig fremtidig leder', 'Synlig leder', 'Testperson'])
      const details = await db.query('select name from public.revue_details')
      assert.equal(details.rows.length, 0)
      await assert.rejects(db.query(
        `insert into public.revue_leaders (revue_id, name, role) values ($1, 'Uvedkommende', 'Revysjef')`,
        [revealedRevue],
      ))
      const update = await db.query(`update public.revue_leaders set name = 'Endret' where revue_id = $1`, [revealedRevue])
      assert.equal(update.affectedRows, 0)
      const deleted = await db.query('delete from public.revue_leaders where revue_id = $1', [revealedRevue])
      assert.equal(deleted.affectedRows, 0)
    })
  }
})

test('editors can see and manage leaders for an unrevealed revue', async () => {
  await as('authenticated', editor, async () => {
    const rows = (await db.query('select name from public.revue_leaders order by name')).rows
    assert.equal(rows.length, 5)
    const result = await db.query(`update public.revue_leaders set role = 'Nestsjef' where revue_id = $1`, [unrevealedRevue])
    assert.equal(result.affectedRows, 1)
    const inserted = await db.query(
      `insert into public.revue_leaders (revue_id, name, role) values ($1, 'Ny leder', 'PR-sjef') returning id`,
      [unrevealedRevue],
    )
    const deleted = await db.query('delete from public.revue_leaders where id = $1', [inserted.rows[0].id])
    assert.equal(deleted.affectedRows, 1)
  })
})

test('migration adds the initial board to an existing revue', async () => {
  const { db: upgraded } = await createTestDatabase(undefined, async (database, file) => {
    if (file.endsWith('20261203195721_revue_leaders.sql')) {
      await database.exec(`
        insert into public.revues (year, slug, visible_from, name_reveal_at)
        values (2024, 'existing-2024', now(), now()),
               (2025, 'existing-2025', now(), now()),
               (2026, 'existing-2026', now(), now());
        insert into public.gallery_albums (slug, title, revue_id)
        values ('objektivt-sett', 'Testalbum', null),
               ('skal-skal-ikke', 'Eksisterende kobling', (select id from public.revues where year = 2024)),
               ('tidligere', 'Blandede år', null)`)
    }
  })
  try {
    const result = await upgraded.query(`
      select count(*)::int as count from public.revue_leaders l
      join public.revues r on r.id = l.revue_id where r.year = 2025`)
    assert.equal(result.rows[0].count, 12)
    const albums = await upgraded.query(`
      select a.slug, r.year from public.gallery_albums a
      left join public.revues r on r.id = a.revue_id order by a.slug`)
    assert.deepEqual(albums.rows, [
      { slug: 'objektivt-sett', year: 2025 },
      { slug: 'skal-skal-ikke', year: 2024 },
      { slug: 'tidligere', year: null },
    ])
  } finally {
    await upgraded.close()
  }
})
