-- Archived revues with their public YouTube recordings.
-- Safe to run more than once: revues that already exist (by year) are skipped.
do $$
declare
  r record;
  v jsonb;
  revue uuid;
  video uuid;
  released timestamptz;
begin
  for r in select * from (values
    (2026, 'skal-skal-ikke', 'Skal, skal ikke', 'skal_skal_ikke.webp', '[["full","bV8POVzQ7Fo"]]'),
    (2025, 'objektivt-sett', 'Objektivt sett', 'objektivt_sett_dark_logo.webp', '[["full","w6pnAzlhoaM"]]'),
    (2024, 'best-for', 'Best før', 'best_foer_logo.webp', '[["full","gYgAegpTmyI"]]'),
    (2023, 'grevens-tid', 'Grevens tid – 23:59', 'grevens_tid_logo.webp', '[["full","GzcgzNqLaRc"]]'),
    (2022, 'svin-pa-skogen', 'Svin på skogen', 'Svin_paa_skogen_logo.webp', '[["full","EiuAtR7zPI4"]]'),
    (2021, 'marionett', 'Marionett', 'marionett.webp', '[["full","TvA-oNItlwA"]]'),
    (2020, 'satte-spor', 'Satte spor', 'satte_spor.webp', '[["full","dB0fC4VJsGI"]]'),
    (2019, 'kult', 'Kult!', 'kult.webp', '[["full","3XtropmKsrg"]]'),
    (2018, 'solidarisk', 'Solidarisk', 'solidarisk_web.webp', '[["act_1","yfLDWofs0-8"],["act_2","8b91ozp3i6Y"]]'),
    (2017, 'push-pop-baluba', 'Push Pop Baluba!', 'pushpop_small.webp', '[["act_1","8lyOg-lV1pg"],["act_2","gYTWXmaQfZk"]]')
  ) as t(year, slug, name, logo, videos)
  loop
    continue when exists (select 1 from public.revues where year = r.year);
    released := make_timestamptz(r.year, 3, 1, 12, 0, 0, 'Europe/Oslo');

    insert into public.revues (year, slug, visible_from, name_reveal_at)
      values (r.year, r.slug, released, released) returning id into revue;
    insert into public.revue_details (revue_id, name, poster_path)
      values (revue, r.name, 'images/revy_logoer/' || r.logo);

    perform private.seed_initial_revue_leaders(revue);

    for v in select * from jsonb_array_elements(r.videos::jsonb) loop
      insert into public.revue_videos (revue_id, title, kind, sort_order, published_at)
        values (revue,
          case v->>0 when 'full' then 'Hele forestillingen' when 'act_1' then 'Akt 1' else 'Akt 2' end,
          v->>0, case v->>0 when 'act_2' then 2 else 1 end, released)
        returning id into video;
      insert into public.video_sources (video_id, revue_id, provider, state, published_at, youtube_video_id)
        values (video, revue, 'youtube', 'ready', released, v->>1);
    end loop;

    update public.revue_details d set
      full_video_id = (select id from public.revue_videos where revue_id = revue and kind = 'full'),
      act_one_video_id = (select id from public.revue_videos where revue_id = revue and kind = 'act_1'),
      act_two_video_id = (select id from public.revue_videos where revue_id = revue and kind = 'act_2')
    where d.revue_id = revue;
  end loop;

  -- The current revue has no public name or details until editors reveal them.
  insert into public.revues (year, slug, visible_from, is_current)
  values (2027, '2027', now(), not exists (select 1 from public.revues where is_current))
  on conflict (year) do nothing returning id into revue;
  if found then
    perform private.seed_initial_revue_leaders(revue);
  end if;
end $$;

-- Separate from the loop so it is also added to revues seeded before the playlist existed.
insert into public.revue_playlists (revue_id, youtube_playlist_id, published_at)
select id, 'PLeAA7WakWMJqRvvVc10B9Pr5o_UG18xuX', make_timestamptz(2026, 3, 1, 12, 0, 0, 'Europe/Oslo')
from public.revues where year = 2026
on conflict (revue_id) do nothing;

-- Existing public gallery content. Existing albums are left to their editors.
do $$
declare
  album record;
  photo record;
  album_id uuid;
begin
  for album in select * from (values
    ('gruppebilder', 'Gruppebilder', 0, '', array[
      'skal_skal_ikke.webp', 'objektivt_sett.webp', 'best_foer.webp',
      'grevens_tid.webp', 'kult.webp', 'solidarisk.webp'
    ]),
    ('skal-skal-ikke', 'Skal, skal ikke', 1, 'skal_skal_ikke/', array[
      'IMG_1014.webp', 'IMG_1028.webp', 'IMG_1038.webp', 'IMG_1056.webp', 'IMG_1077.webp', 'IMG_1094.webp',
      'IMG_1102.webp', 'IMG_1119.webp', 'IMG_1127.webp', 'IMG_1142.webp', 'IMG_1150.webp', 'IMG_1164.webp',
      'IMG_1187.webp', 'IMG_1228.webp', 'IMG_1278.webp', 'IMG_1283.webp', 'IMG_1301.webp', 'IMG_1308.webp'
    ]),
    ('objektivt-sett', 'Objektivt sett', 2, 'objektivt_sett/', array[
      'IMG_0033.webp', 'IMG_0036.webp', 'IMG_0057.webp', 'IMG_0202.webp', 'IMG_0221.webp', 'IMG_0248.webp',
      'IMG_0256.webp', 'IMG_0266.webp', 'IMG_0299.webp', 'IMG_0309.webp', 'IMG_0329.webp', 'IMG_0340.webp',
      'IMG_0445.webp', 'IMG_0463.webp', 'IMG_0467.webp', 'IMG_0533.webp', 'IMG_0544.webp', 'IMG_0550.webp',
      'IMG_0572.webp', 'IMG_0574.webp', 'IMG_0617.webp', 'IMG_0631.webp', 'IMG_0634.webp', 'IMG_0653.webp',
      'IMG_0683.webp', 'IMG_0694.webp', 'IMG_0709.webp'
    ]),
    ('tidligere', 'Tidligere', 3, '', array[
      'DSC01843.webp', 'DSC01856.webp', 'DSC01873.webp', 'DSCF7591.webp', 'DSCF7610.webp', 'DSCF7721.webp',
      'DSCF7730.webp', 'DSCF7751.webp', 'DSCF7794.webp', 'DSCF7805.webp', 'DSCF7821.webp', 'DSC_0021.webp',
      'DSC_1999.webp', 'DSC_2156.webp', 'DSC_2193.webp', 'P3050036.webp', 'P3170242.webp'
    ])
  ) as data(slug, title, sort_order, folder, filenames)
  loop
    album_id := null;
    insert into public.gallery_albums (slug, title, sort_order, published_at, revue_id)
      values (album.slug, album.title, album.sort_order, now(),
        (select id from public.revues where year = case album.slug
          when 'skal-skal-ikke' then 2026
          when 'objektivt-sett' then 2025
          else null
        end))
      on conflict (slug) do nothing returning id into album_id;
    if album_id is null then continue; end if;

    for photo in
      select filename, ordinality - 1 as position
      from unnest(album.filenames) with ordinality as files(filename, ordinality)
    loop
      if album.slug = 'gruppebilder' then
        insert into public.gallery_photos (album_id, storage_path, alt_text, caption, sort_order)
        select album_id, 'images/gruppebilder/' || photo.filename, labels.alt, labels.caption, photo.position
        from (values
          ('skal_skal_ikke.webp', 'Gruppebilde fra Skal, skal ikke', 'Skal, skal ikke · 2026'),
          ('objektivt_sett.webp', 'Gruppebilde fra Objektivt sett', 'Objektivt sett · 2025'),
          ('best_foer.webp', 'Gruppebilde fra Best før', 'Best før · 2024'),
          ('grevens_tid.webp', 'Gruppebilde fra Grevens tid', 'Grevens tid · 2023'),
          ('kult.webp', 'Gruppebilde fra Kult', 'Kult · 2019'),
          ('solidarisk.webp', 'Gruppebilde fra Solidarisk', 'Solidarisk · 2018')
        ) as labels(filename, alt, caption)
        where labels.filename = photo.filename;
      else
        insert into public.gallery_photos (album_id, storage_path, alt_text, sort_order)
        values (album_id, 'images/gallery/' || album.folder || photo.filename, 'Bilde fra ' || album.title, photo.position);
      end if;
    end loop;
  end loop;
end $$;
