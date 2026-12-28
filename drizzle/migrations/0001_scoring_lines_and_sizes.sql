alter table public.bingos drop constraint bingos_size_check;
alter table public.bingos add constraint bingos_size_check check (size between 3 and 7);

drop view public.leaderboard;

-- per card: completed activities, pending marks and complete rows, columns and diagonals
create view public.card_scores with (security_invoker = on) as
select
  c.id as card_id,
  c.user_id,
  coalesce(d.done, 0) as done,
  coalesce(d.pending, 0) as pending,
  coalesce(l.lines, 0) as lines
from public.cards c
join public.bingos b on b.id = c.bingo_id
left join lateral (
  select
    (count(*) filter (where cc.status = 'done'))::integer as done,
    (count(*) filter (where cc.status = 'pending'))::integer as pending
  from public.card_cells cc where cc.card_id = c.id
) d on true
left join lateral (
  select count(*)::integer as lines from (
    select 1 from public.card_cells cc
      where cc.card_id = c.id and cc.status = 'done'
      group by cc.position / b.size having count(*) = b.size
    union all
    select 1 from public.card_cells cc
      where cc.card_id = c.id and cc.status = 'done'
      group by cc.position % b.size having count(*) = b.size
    union all
    select 1 from public.card_cells cc
      where cc.card_id = c.id and cc.status = 'done' and cc.position / b.size = cc.position % b.size
      having count(*) = b.size
    union all
    select 1 from public.card_cells cc
      where cc.card_id = c.id and cc.status = 'done' and cc.position / b.size + cc.position % b.size = b.size - 1
      having count(*) = b.size
  ) x
) l on true;
grant select on public.card_scores to anon, authenticated;

-- leaderboard: 1 point per completed activity + 3 per complete row, column or diagonal
create view public.leaderboard with (security_invoker = on) as
select
  p.id as user_id,
  p.display_name,
  coalesce(sum(s.done), 0)::integer as done,
  coalesce(sum(s.lines), 0)::integer as lines,
  (coalesce(sum(s.done), 0) + 3 * coalesce(sum(s.lines), 0))::integer as score,
  coalesce(sum(s.pending), 0)::integer as pending,
  count(s.card_id)::integer as cards_count
from public.profiles p
join public.card_scores s on s.user_id = p.id
group by p.id, p.display_name;
grant select on public.leaderboard to anon, authenticated;
