-- members only: leaderboard, participants and cards
drop policy "Anyone can read cards" on public.cards;
create policy "Members read cards" on public.cards for select to authenticated using (true);
drop policy "Anyone can read cells" on public.card_cells;
create policy "Members read cells" on public.card_cells for select to authenticated using (true);
drop policy "Visitors read enrolled participants" on public.profiles;
revoke select on public.cards, public.card_cells, public.profiles from anon;
revoke select on public.card_scores, public.leaderboard from anon;

-- internal: creates the card with the activities shuffled; callers check who may enrol
create or replace function public.create_card(_bingo_id uuid, _user_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _size integer;
  _count integer;
  _card_id uuid;
begin
  select size into _size from public.bingos where id = _bingo_id;
  if _size is null then
    raise exception 'Bingo não encontrado';
  end if;
  select count(*) into _count from public.bingo_activities where bingo_id = _bingo_id;
  if _count <> _size * _size then
    raise exception 'Este bingo precisa de exatamente % atividades (tem %)', _size * _size, _count;
  end if;
  insert into public.cards (bingo_id, user_id) values (_bingo_id, _user_id)
  on conflict (bingo_id, user_id) do nothing
  returning id into _card_id;
  if _card_id is null then
    select id into _card_id from public.cards where bingo_id = _bingo_id and user_id = _user_id;
    return _card_id;
  end if;
  insert into public.card_cells (card_id, activity_id, position)
  select _card_id, a.id, (row_number() over (order by random()))::integer - 1
  from public.bingo_activities a where a.bingo_id = _bingo_id;
  return _card_id;
end $$;
revoke execute on function public.create_card(uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_card(uuid, uuid) to service_role;

create or replace function public.enroll_participant(_bingo_id uuid, _user_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Apenas administradores podem inscrever participantes';
  end if;
  return public.create_card(_bingo_id, _user_id);
end $$;

-- invite links: one active link per bingo, reusable until the administrator turns it off
create table public.bingo_invites (
  id uuid primary key default gen_random_uuid(),
  bingo_id uuid not null references public.bingos(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index bingo_invites_bingo_id_idx on public.bingo_invites (bingo_id);
create unique index bingo_invites_one_active_idx on public.bingo_invites (bingo_id) where revoked_at is null;
grant select, insert, update on public.bingo_invites to authenticated;
grant all on public.bingo_invites to service_role;
alter table public.bingo_invites enable row level security;
create policy "Admins read invites" on public.bingo_invites for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins create invites" on public.bingo_invites for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update invites" on public.bingo_invites for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- what a visitor holding a valid link may see before signing in
create or replace function public.invite_info(_token text)
returns table (bingo_name text, bingo_description text, size integer)
language sql stable security definer set search_path = public as $$
  select b.name, b.description, b.size
  from public.bingo_invites i join public.bingos b on b.id = i.bingo_id
  where i.token = _token and i.revoked_at is null
$$;
revoke execute on function public.invite_info(text) from public;
grant execute on function public.invite_info(text) to anon, authenticated, service_role;

-- the signed-in holder of a valid link joins the bingo and gets their own card
create or replace function public.accept_invite(_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _bingo_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Inicie sessão para aceitar o convite';
  end if;
  select bingo_id into _bingo_id from public.bingo_invites
  where token = _token and revoked_at is null;
  if _bingo_id is null then
    raise exception 'Este convite já não é válido';
  end if;
  return public.create_card(_bingo_id, auth.uid());
end $$;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated, service_role;