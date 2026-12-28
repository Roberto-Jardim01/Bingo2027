drop policy "Anyone can read profiles" on public.profiles;

create policy "Visitors read enrolled participants" on public.profiles
  for select to anon
  using (id in (select user_id from public.cards));

create policy "Members read participants, self, or all as admin" on public.profiles
  for select to authenticated
  using (
    id in (select user_id from public.cards)
    or id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );
