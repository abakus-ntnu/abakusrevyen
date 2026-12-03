import { readFileSync } from 'node:fs'
import { createTestDatabase } from './test-database.mjs'

const { db } = await createTestDatabase()
const seed = readFileSync(new URL('../seed.sql', import.meta.url), 'utf8')
await db.exec(seed)

const leaderCounts = (await db.query(`
  select r.year, count(l.id)::int as leaders
  from public.revues r left join public.revue_leaders l on l.revue_id = r.id
  group by r.year order by r.year`)).rows
const editable = (await db.query(`
  select l.id from public.revue_leaders l join public.revues r on r.id = l.revue_id
  where r.year = 2025 order by l.sort_order limit 1`)).rows[0]
if (editable) await db.query(`update public.revue_leaders set name = 'Redigert testnavn' where id = $1`, [editable.id])
await db.exec(`
  delete from public.revue_leaders
  where revue_id = (select id from public.revues where year = 2026)`)
await db.exec(seed) // must be safe to re-run
const updated = editable && (await db.query(`select name from public.revue_leaders where id = $1`, [editable.id])).rows[0]
const deleted = (await db.query(`
  select count(*)::int as count from public.revue_leaders l
  join public.revues r on r.id = l.revue_id where r.year = 2026`)).rows[0]

// Read the archive the way the website does: as an anonymous visitor through RLS.
await db.exec('set role anon')
const rows = (await db.query(`
  select r.year, d.name, count(s.id)::int as sources
  from public.revues r
  join public.revue_details d on d.revue_id = r.id
  join public.revue_videos v on v.revue_id = r.id
  join public.video_sources s on s.video_id = v.id
  group by r.year, d.name order by r.year`)).rows
const playlists = (await db.query(`select youtube_playlist_id from public.revue_playlists`)).rows
const current = (await db.query(`
  select r.year, d.name from public.revues r
  left join public.revue_details d on d.revue_id = r.id
  where r.is_current`)).rows
const albums = (await db.query(`
  select a.slug, count(p.id)::int as photos
  from public.gallery_albums a
  left join public.gallery_photos p on p.album_id = a.id
  group by a.slug order by a.slug`)).rows
const albumYears = (await db.query(`
  select a.slug, r.year
  from public.gallery_albums a
  left join public.revues r on r.id = a.revue_id
  order by a.slug`)).rows
const groupPhotos = (await db.query(`
  select p.storage_path, p.caption
  from public.gallery_photos p join public.gallery_albums a on a.id = p.album_id
  where a.slug = 'gruppebilder' order by p.sort_order`)).rows
await db.exec('reset role')
await db.exec(`
  insert into public.gallery_albums (slug, title) values ('kladd', 'Kladd');
  insert into public.gallery_photos (album_id, storage_path)
    select id, 'images/draft.webp' from public.gallery_albums where slug = 'kladd';
`)
await db.exec('set role anon')
const hidden = (await db.query(`
  select
    (select count(*)::int from public.gallery_albums where slug = 'kladd') as albums,
    (select count(*)::int from public.gallery_photos where storage_path = 'images/draft.webp') as photos
`)).rows[0]
await db.exec('reset role')
await db.exec(`
  update public.gallery_albums set title = 'Redigert' where slug = 'tidligere';
  update public.gallery_albums set revue_id = null where slug = 'objektivt-sett';
  delete from public.gallery_photos
    where album_id = (select id from public.gallery_albums where slug = 'tidligere')
      and sort_order = 0;
`)
await db.exec(seed)
const editedAlbum = (await db.query(`
  select a.title, count(p.id)::int as photos
  from public.gallery_albums a
  left join public.gallery_photos p on p.album_id = a.id
  where a.slug = 'tidligere' group by a.title`)).rows[0]
const unlinkedAlbum = (await db.query(`
  select revue_id from public.gallery_albums where slug = 'objektivt-sett'`)).rows[0]
await db.close()

const failures = [
  (leaderCounts.find((row) => row.year === 2017)?.leaders !== 0 ||
    leaderCounts.find((row) => row.year === 2018)?.leaders !== 10 ||
    leaderCounts.find((row) => row.year === 2027)?.leaders !== 14) &&
    'expected confirmed boards for 2018 and 2027, with no guessed 2017 board',
  (!editable || updated?.name !== 'Redigert testnavn' || deleted.count !== 0) &&
    're-running the seed should preserve edited and deleted board entries',
  rows.length !== 10 && `expected 10 public revues, got ${rows.length}`,
  rows[0]?.sources !== 2 && '2017 should have two acts',
  rows.at(-1)?.sources !== 1 && '2026 should have one full video',
  playlists.length !== 1 && `expected the 2026 playlist to be public, got ${playlists.length}`,
  (current.length !== 1 || current[0].year !== 2027) && `expected 2027 as the only current revue, got ${JSON.stringify(current)}`,
  current[0]?.name != null && '2027 should have no public details before its name is revealed',
  JSON.stringify(albums) !== JSON.stringify([
    { slug: 'gruppebilder', photos: 6 },
    { slug: 'objektivt-sett', photos: 27 },
    { slug: 'skal-skal-ikke', photos: 18 },
    { slug: 'tidligere', photos: 17 },
  ]) && `expected four public gallery albums with 68 photos, got ${JSON.stringify(albums)}`,
  JSON.stringify(albumYears) !== JSON.stringify([
    { slug: 'gruppebilder', year: null },
    { slug: 'objektivt-sett', year: 2025 },
    { slug: 'skal-skal-ikke', year: 2026 },
    { slug: 'tidligere', year: null },
  ]) && 'only albums with an unambiguous year should be linked to revues',
  (groupPhotos[0]?.storage_path !== 'images/gruppebilder/skal_skal_ikke.webp'
    || groupPhotos[0]?.caption !== 'Skal, skal ikke · 2026')
    && 'group photos should retain their paths, captions and order',
  (hidden.albums !== 0 || hidden.photos !== 0) && 'draft albums and photos must be hidden from anonymous users',
  (editedAlbum?.title !== 'Redigert' || editedAlbum?.photos !== 16 || unlinkedAlbum?.revue_id !== null)
    && 're-running the seed must not overwrite edits or restore deleted photos',
].filter(Boolean)
console.log(failures.length ? failures.join('\n') : 'seed: 10 revues readable by anon')
process.exit(failures.length ? 1 : 0)
