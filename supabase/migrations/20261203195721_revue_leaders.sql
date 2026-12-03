create table public.revue_leaders (
  id uuid primary key default gen_random_uuid(),
  revue_id uuid not null references public.revues(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  role text not null check (length(trim(role)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index revue_leaders_revue_idx on public.revue_leaders(revue_id, sort_order);
create trigger revue_leaders_updated before update on public.revue_leaders
  for each row execute function private.set_updated_at();

revoke all on public.revue_leaders from public, anon, authenticated;
grant select on public.revue_leaders to anon, authenticated;
grant insert, update, delete on public.revue_leaders to authenticated;
grant all on public.revue_leaders to service_role;

alter table public.revue_leaders enable row level security;

create policy "Published revue leaders are readable"
  on public.revue_leaders for select to anon, authenticated
  using (private.revue_is_revealed(revue_id) or (select private.is_editor()));

create policy "Editors can insert revue leaders"
  on public.revue_leaders for insert to authenticated
  with check ((select private.is_editor()));

create policy "Editors can update revue leaders"
  on public.revue_leaders for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "Editors can delete revue leaders"
  on public.revue_leaders for delete to authenticated
  using ((select private.is_editor()));

-- Used once for existing revues and by the seed only when creating a revue.
create function private.seed_initial_revue_leaders(_revue uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.revue_leaders (revue_id, name, role, sort_order)
  select r.id, item->>0, item->>1, ordinal::integer
  from public.revues r
  cross join lateral jsonb_array_elements(
    coalesce(('{
    "2018": [
      ["Miriam Sandnes", "Revysjef"],
      ["Eirik Skjærseth", "Scenesjef"],
      ["Tia Celine Sandhu", "Økonomiansvarlig"],
      ["Haakon Hagen", "Manussjef"],
      ["Kristian in''t Veld", "Teknikksjef"],
      ["Jenny Bøvold", "Regissør"],
      ["Christian Ziegenhahn Jensen", "Regissør"],
      ["Jonathan Eriksen", "Kapellmester"],
      ["Andreas F. Eikeland", "Sosialsjef"],
      ["Anna Roarsen", "Dansesjef"]
    ],
    "2019": [
      ["Espen Sørhaug", "Regi"],
      ["Hedda Langvik", "Sjæf"],
      ["Torstein Otterlei", "Manus"],
      ["Brage Lytskjold", "Scene"],
      ["Knut Formo", "Scene"],
      ["Anette Steinbråten", "Sosial"],
      ["Aleksander Styrmoe", "Teknikk"],
      ["Nora Vaage Valen", "PR"],
      ["Dharshini Tharmarajan", "Økonomi"],
      ["Monika Stephanie Holmes", "Kostyme"],
      ["Anna Kristine Roarsen", "Dans"],
      ["Henrik Grønbech", "Band"],
      ["Amalie Henni", "PR"]
    ],
    "2020": [
      ["Jonathan Johannessen", "Revysjef / regissør"],
      ["Eirik Høgdahl Skjærseth", "Nestleder / revysjef"],
      ["Håvard Opheim", "Økonomiansvarlig"],
      ["Sigurd Lundberg Olsen", "Scenesjef"],
      ["Eline Gotaas", "Kostymesjef"],
      ["Maria Nord-Varhaug", "Kostymesjef"],
      ["Jonathan Eriksen", "Kappellmester (Bandsjef)"],
      ["Ingunn Furuberg", "Dansesjef"],
      ["Jakob Lund Johannessen", "Teknikksjef"],
      ["Alexey Gusev", "Teknikksjef"],
      ["Christian Ziegenhahn", "Manussjef"],
      ["Royce Lu", "Kosesjef"],
      ["Magnus Hanesand", "PR-sjef"]
    ],
    "2021": [
      ["Marit Lindstad", "Revysjef"],
      ["Jenny Hellerud", "Revysjef og regissør"],
      ["Anna Roarsen", "Økonomisjef"],
      ["Simen Aarnseth", "Manussjef"],
      ["Pantea Joobanian", "Kostymesjef"],
      ["Jacob Odgård Tørring", "Teknikksjef (lys)"],
      ["Jakob Johannessen", "Teknikksjef (lyd)"],
      ["Alexander Lu", "Stemningssjef"],
      ["Royce Lu", "Dansesjef"],
      ["Anne Ørbæk", "PR-sjef"],
      ["Erling Rørvik", "Bandsjef"],
      ["Espen Sørhaug", "Nestleder/korsjef"],
      ["Sigurd Varhaugvik", "Scenesjef"],
      ["Hanne Æsøy Nes", "Scenesjef"]
    ],
    "2022": [
      ["Simen Aarnseth", "Revysjef"],
      ["Sigurd Varhaugvik", "Nestleder"],
      ["Hedda Mathilde Langvik", "Økonomisjef"],
      ["Steffen Trog", "Regissør"],
      ["Marit Lindstad", "Manussjef"],
      ["Nicoline Mork", "Kostymesjef"],
      ["Marcus Frenje", "Teknikksjef"],
      ["Alf Berger Husem", "Sosialsjef"],
      ["Marie Hovland", "Dansesjef"],
      ["Thea Alhgren", "PR-sjef"],
      ["Sigrid Greiff Elnan", "Bandsjef"],
      ["Anna Fridtun Aarekol", "Bandsjef"],
      ["Christopher Løkken", "Scenesjef"]
    ],
    "2023": [
      ["Nicoline Mork", "Revysjef"],
      ["Christopher Løkken", "Nestleder"],
      ["Magnus Hanesand", "Økonomiansvarlig"],
      ["Asgeir Mehl Santi", "Regissør"],
      ["Jesper Steinsrud", "Manussjef"],
      ["Andreas Skagen", "Musikalsk regissør"],
      ["Anna Storli Tveit", "Kostymesjef"],
      ["Henrik Tøn Løvhaug", "Teknikksjef"],
      ["Dharshini Tharmarajan", "Dansesjef"],
      ["Samund Ertesvåg", "PR-sjef"],
      ["Camilla Zapffe", "Sosialsjef"],
      ["Mathias Hamre", "Scenesjef"],
      ["Oskar Sveinsen", "Scenesjef"],
      ["Iselin Eriksen Eng", "Bandsjef"]
    ],
    "2024": [
      ["Jonas Wolla", "Revysjef"],
      ["Emma Amalie Pedersen", "Nestleder"],
      ["Adrian Nasir Fauske", "Økonomiansvarlig"],
      ["Elisabeth Gjerde Tholvsen", "Regissør"],
      ["Daniel Marks Aarset", "Manussjef"],
      ["Andreas Skagen", "Musikalsk regissør"],
      ["Asgeir Mehl Santi", "Skuespillinstruktør"],
      ["Sofie Othilie Dregi", "Kostymesjef"],
      ["Eirik Lorgen Tanberg", "Teknikksjef"],
      ["Eskil Østbø", "Teknikksjef"],
      ["Anne Linnebo Olderheim", "Dansesjef"],
      ["Annika Størvold", "PR-sjef"],
      ["Ingeborg Lundamo Lien", "Sosialsjef"],
      ["Aiman Nadeem", "Scenesjef"],
      ["Anders Furdal Wold", "Scenesjef"],
      ["Oskar Sveinsen", "Bandinstruktør"]
    ],
    "2025": [
      ["Mathias Hamre", "Revysjef"],
      ["Petra Hoveid", "Nestleder"],
      ["Axel Strand", "Økonomiansvarlig"],
      ["Rikke Schjønsby", "Regissør"],
      ["Daniel Yang Hansen", "Skuespillerinstruktør"],
      ["Emili Ahlgren", "Kostymesjef"],
      ["Vebjørn Nyvoll", "Teknikksjef"],
      ["Emilie Skirdal Frøhaug", "Dansesjef"],
      ["Kasper Mustad Juell", "Scenesjef"],
      ["Nora Haakenstad", "Bandinstruktør"],
      ["Dina Hagen Steinskog", "Sosialsjef"],
      ["Julie Høgetveit", "PR-sjef"]
    ],
    "2026": [
      ["Oda Kristin Gripenberg", "Revysjef"],
      ["Ann-Marie Aeronuwy Francoise RevillardF", "Nestleder"],
      ["Daniel Fossan", "Økonomiansvarlig"],
      ["Sofie Furnesvik Eikeland", "Kostymesjef"],
      ["Iver Ringheim", "Dansesjef"],
      ["Nicolai Anker Frigaard", "Teknikksjef"],
      ["Anne Linnebo Olderheim", "Assisterende regissør"],
      ["Aurora Maan Ackerman", "Sosialsjef"],
      ["Kristian Iver Berget", "Regissør"],
      ["Ivan Gushkov", "Bandsjef"],
      ["Aiman Nadeem", "Scenesjef"],
      ["Sigrid Rabben Ludvigsen", "PR-sjef"]
    ],
    "2027": [
      ["Linnéa Josefine Johannesen", "Revysjef"],
      ["Rikke Schjønsby", "Nestleder"],
      ["Carl Christian Steen", "Økonomiansvarlig"],
      ["Brage Tiller Naustan", "Regissør"],
      ["Camilla Klem", "Assisterende regissør"],
      ["Phillip Nilsen Bjørnevoll", "Musikalsk regissør"],
      ["Andreas Kluge Svendsrud", "Manusansvarlig"],
      ["William Sæther", "Teknikksjef"],
      ["Viktor Grevskott", "Scenesjef"],
      ["Sebastian Aarsheim", "PR-sjef"],
      ["Eirik Røed", "Bandsjef"],
      ["Madelen Hellervik Lothe", "Kostymesjef"],
      ["Sander Rom Skofsrud", "Sosialsjef"],
      ["Ellen Sølvsberg Urdal", "Dansesjef"]
    ]
  }'::jsonb)->r.year::text, '[]'::jsonb)
  ) with ordinality as board(item, ordinal)
  where r.id = _revue;
$$;

revoke all on function private.seed_initial_revue_leaders(uuid) from public, anon, authenticated, service_role;
select private.seed_initial_revue_leaders(id) from public.revues;

update public.gallery_albums a
set revue_id = r.id
from public.revues r
where a.revue_id is null
  and ((a.slug = 'objektivt-sett' and r.year = 2025)
    or (a.slug = 'skal-skal-ikke' and r.year = 2026));