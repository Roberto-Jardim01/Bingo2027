create type public.app_role as enum ('admin', 'user');
create type public.cell_status as enum ('empty', 'pending', 'done');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Anyone can read profiles" on public.profiles for select to anon, authenticated using (true);

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- emails that become admin on sign-up (private)
create table public.admin_emails (
  email text primary key
);
grant all on public.admin_emails to service_role;
alter table public.admin_emails enable row level security;

-- bingos
create table public.bingos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  size integer not null default 5 check (size in (3, 4, 5)),
  created_at timestamptz not null default now()
);
grant select on public.bingos to anon;
grant select, insert, update, delete on public.bingos to authenticated;
grant all on public.bingos to service_role;
alter table public.bingos enable row level security;
create policy "Anyone can read bingos" on public.bingos for select to anon, authenticated using (true);
create policy "Admins insert bingos" on public.bingos for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update bingos" on public.bingos for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete bingos" on public.bingos for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- activities
create table public.bingo_activities (
  id uuid primary key default gen_random_uuid(),
  bingo_id uuid not null references public.bingos(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);
create index bingo_activities_bingo_id_idx on public.bingo_activities (bingo_id);
grant select on public.bingo_activities to anon;
grant select, insert, update, delete on public.bingo_activities to authenticated;
grant all on public.bingo_activities to service_role;
alter table public.bingo_activities enable row level security;
create policy "Anyone can read activities" on public.bingo_activities for select to anon, authenticated using (true);
create policy "Admins insert activities" on public.bingo_activities for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update activities" on public.bingo_activities for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete activities" on public.bingo_activities for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- cards
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  bingo_id uuid not null references public.bingos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  frozen boolean not null default false,
  created_at timestamptz not null default now(),
  unique (bingo_id, user_id)
);
create index cards_user_id_idx on public.cards (user_id);
grant select on public.cards to anon;
grant select, update, delete on public.cards to authenticated;
grant all on public.cards to service_role;
alter table public.cards enable row level security;
create policy "Anyone can read cards" on public.cards for select to anon, authenticated using (true);
create policy "Admins update cards" on public.cards for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete cards" on public.cards for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- card cells
create table public.card_cells (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  activity_id uuid not null references public.bingo_activities(id) on delete cascade,
  position integer not null,
  status public.cell_status not null default 'empty',
  frozen boolean not null default false,
  marked_at timestamptz,
  unique (card_id, position),
  unique (card_id, activity_id)
);
create index card_cells_activity_id_idx on public.card_cells (activity_id);
create index card_cells_done_idx on public.card_cells (marked_at desc, id) where status = 'done';
create index card_cells_pending_idx on public.card_cells (card_id) where status = 'pending';
grant select on public.card_cells to anon;
grant select, update on public.card_cells to authenticated;
grant all on public.card_cells to service_role;
alter table public.card_cells enable row level security;
create policy "Anyone can read cells" on public.card_cells for select to anon, authenticated using (true);
create policy "Admins update cells" on public.card_cells for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- keep the completion date in step with the status
create or replace function public.card_cells_set_marked_at()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'done' then
    if old.status is distinct from 'done' then
      new.marked_at := now();
    end if;
  else
    new.marked_at := null;
  end if;
  return new;
end $$;
create trigger card_cells_marked_at before update on public.card_cells
  for each row execute function public.card_cells_set_marked_at();

-- profile + admin role on sign-up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name text;
begin
  _name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Participante'
  );
  insert into public.profiles (id, display_name) values (new.id, left(_name, 60))
  on conflict (id) do nothing;
  if new.email is not null and exists (select 1 from public.admin_emails where lower(email) = lower(new.email)) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- enrol one participant: creates the card with the activities shuffled
create or replace function public.enroll_participant(_bingo_id uuid, _user_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _size integer;
  _count integer;
  _card_id uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Apenas administradores podem inscrever participantes';
  end if;
  select size into _size from public.bingos where id = _bingo_id;
  if _size is null then
    raise exception 'Bingo não encontrado';
  end if;
  select count(*) into _count from public.bingo_activities where bingo_id = _bingo_id;
  if _count <> _size * _size then
    raise exception 'Este bingo precisa de exatamente % atividades (tem %)', _size * _size, _count;
  end if;
  select id into _card_id from public.cards where bingo_id = _bingo_id and user_id = _user_id;
  if _card_id is not null then
    return _card_id;
  end if;
  insert into public.cards (bingo_id, user_id) values (_bingo_id, _user_id) returning id into _card_id;
  insert into public.card_cells (card_id, activity_id, position)
  select _card_id, a.id, (row_number() over (order by random()))::integer - 1
  from public.bingo_activities a where a.bingo_id = _bingo_id;
  return _card_id;
end $$;
revoke execute on function public.enroll_participant(uuid, uuid) from public, anon;
grant execute on function public.enroll_participant(uuid, uuid) to authenticated, service_role;

-- enrol every participant that is not an administrator
create or replace function public.enroll_all_participants(_bingo_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  _user record;
  _n integer := 0;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Apenas administradores podem inscrever participantes';
  end if;
  for _user in
    select p.id from public.profiles p
    where not exists (select 1 from public.cards c where c.bingo_id = _bingo_id and c.user_id = p.id)
      and not exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin')
  loop
    perform public.enroll_participant(_bingo_id, _user.id);
    _n := _n + 1;
  end loop;
  return _n;
end $$;
revoke execute on function public.enroll_all_participants(uuid) from public, anon;
grant execute on function public.enroll_all_participants(uuid) to authenticated, service_role;

-- a participant marks an empty cell of their own card
create or replace function public.mark_cell(_cell_id uuid, _status public.cell_status)
returns void language plpgsql security definer set search_path = public as $$
declare
  _cell record;
begin
  if _status not in ('pending', 'done') then
    raise exception 'Marcação inválida';
  end if;
  select cc.status, cc.frozen as cell_frozen, c.frozen as card_frozen, c.user_id
    into _cell
  from public.card_cells cc join public.cards c on c.id = cc.card_id
  where cc.id = _cell_id
  for update of cc;
  if not found then
    raise exception 'Atividade não encontrada';
  end if;
  if auth.uid() is null or _cell.user_id <> auth.uid() then
    raise exception 'Só pode marcar atividades do seu próprio cartão';
  end if;
  if _cell.card_frozen then
    raise exception 'Este cartão está congelado';
  end if;
  if _cell.cell_frozen then
    raise exception 'Esta atividade está congelada';
  end if;
  if _cell.status <> 'empty' then
    raise exception 'Esta atividade já está marcada';
  end if;
  update public.card_cells set status = _status where id = _cell_id;
end $$;
revoke execute on function public.mark_cell(uuid, public.cell_status) from public, anon;
grant execute on function public.mark_cell(uuid, public.cell_status) to authenticated, service_role;

-- leaderboard: 1 point per completed activity
create view public.leaderboard with (security_invoker = on) as
select
  p.id as user_id,
  p.display_name,
  (count(cc.id) filter (where cc.status = 'done'))::integer as score,
  (count(cc.id) filter (where cc.status = 'pending'))::integer as pending,
  (count(distinct c.id))::integer as cards_count
from public.profiles p
join public.cards c on c.user_id = p.id
left join public.card_cells cc on cc.card_id = c.id
group by p.id, p.display_name;
grant select on public.leaderboard to anon, authenticated;
