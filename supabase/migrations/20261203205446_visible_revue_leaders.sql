alter policy "Published revue leaders are readable"
  on public.revue_leaders
  using (
    (select private.is_editor())
    or exists (
      select 1 from public.revues r
      where r.id = revue_leaders.revue_id
        and r.visible_from <= now()
    )
  );