-- Opt-in leaderboards built from self-reported session summaries.
-- Shown publicly: nickname, avatar and the board value. Nothing else leaves the owner's rows.
-- Limits and their reasons: docs/science.md section 10.

create table public.session_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_session_id text not null check (length(client_session_id) between 1 and 64),
  day date not null,
  strength_volume_kg numeric(10, 1) not null default 0 check (strength_volume_kg >= 0),
  strength_sets smallint not null default 0 check (strength_sets between 0 and 200),
  duration_min smallint not null check (duration_min between 1 and 600),
  cardio_min smallint not null default 0 check (cardio_min between 0 and 600),
  status text not null default 'ok' check (status in ('ok', 'held', 'removed')),
  hold_reason text,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_session_id)
);
create index session_summaries_day on public.session_summaries (day) where status = 'ok';
create index session_summaries_held on public.session_summaries (submitted_at) where status = 'held';
alter table public.session_summaries enable row level security;
create trigger session_summaries_touch before update on public.session_summaries for each row execute function private.touch_updated_at();

revoke all on public.session_summaries from anon, authenticated;
grant select, delete on public.session_summaries to authenticated;
grant all on public.session_summaries to service_role;
create policy "summaries: owner reads" on public.session_summaries for select to authenticated using ((select auth.uid()) = user_id);
create policy "summaries: owner deletes" on public.session_summaries for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- submission

-- Runs as the definer so it can write; the caller is always auth.uid(), never a parameter.
create function private.submit_summary(p_client_id text, p_day date, p_volume numeric, p_sets integer, p_duration integer, p_cardio integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text;
  v_existing text;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if not coalesce((select leaderboard_opt_in from public.profiles where id = v_uid), false) then raise exception 'not_opted_in'; end if;
  if p_day is null or p_day < (now() at time zone 'utc')::date - 35 or p_day > (now() at time zone 'utc')::date + 1 then raise exception 'out_of_window'; end if;
  if (select count(*) from public.session_summaries where user_id = v_uid and updated_at > now() - interval '1 day') >= 30 then raise exception 'rate_limited'; end if;
  -- Impossible values are refused outright.
  if p_volume is null or p_volume < 0 or p_volume > 100000 or p_sets not between 0 and 200 or p_duration not between 1 and 600
     or p_cardio not between 0 and 600 or p_cardio > p_duration or (p_sets = 0 and p_volume > 0) then
    raise exception 'implausible';
  end if;
  -- Unlikely values are kept but held for review, out of every board until an admin approves them.
  v_reason := case
    when p_volume > 40000 then 'volume_session'
    when p_volume / p_duration > 1000 then 'volume_rate'
    when p_sets > p_duration * 2 then 'set_rate'
    when p_cardio > 240 then 'cardio_session'
    when p_volume > 0 and (select count(*) from public.session_summaries
         where user_id = v_uid and day = p_day and strength_volume_kg > 0 and client_session_id <> p_client_id and status <> 'removed') >= 2 then 'sessions_per_day'
  end;
  select status into v_existing from public.session_summaries where user_id = v_uid and client_session_id = p_client_id;
  if v_existing = 'removed' then return 'removed'; end if;
  insert into public.session_summaries (user_id, client_session_id, day, strength_volume_kg, strength_sets, duration_min, cardio_min, status, hold_reason)
  values (v_uid, p_client_id, p_day, round(p_volume, 1), p_sets, p_duration, p_cardio, case when v_reason is null then 'ok' else 'held' end, v_reason)
  on conflict (user_id, client_session_id) do update set day = excluded.day, strength_volume_kg = excluded.strength_volume_kg,
    strength_sets = excluded.strength_sets, duration_min = excluded.duration_min, cardio_min = excluded.cardio_min,
    status = excluded.status, hold_reason = excluded.hold_reason;
  return case when v_reason is null then 'ok' else 'held' end;
end $$;

create function public.submit_session_summary(p_client_id text, p_day date, p_volume numeric, p_sets integer, p_duration integer, p_cardio integer)
returns text language sql security invoker set search_path = '' as $$
  select private.submit_summary(p_client_id, p_day, p_volume, p_sets, p_duration, p_cardio)
$$;

-- ---------------------------------------------------------------- boards

-- Board values per opted-in user for one period. Only status 'ok' rows count.
--   volume-week: kg x reps lifted in the UTC week (Monday start)
--   consistency: training days in the UTC month, at most 5 credited per week, so rest days never cost rank
--   cardio-week: cardio minutes in the UTC week, credited up to 300 (the top of the WHO range)
create function private.board_scores(p_board text, p_start date)
returns table (user_id uuid, value numeric)
language sql stable security definer set search_path = '' as $$
  with s as (
    select ss.* from public.session_summaries ss join public.profiles p on p.id = ss.user_id
    where ss.status = 'ok' and p.leaderboard_opt_in and p.nickname is not null
      and ss.day >= p_start and ss.day < p_start + case when p_board = 'consistency' then interval '1 month' else interval '7 days' end
  )
  select user_id, sum(strength_volume_kg) from s where p_board = 'volume-week' group by user_id having sum(strength_volume_kg) > 0
  union all
  select user_id, sum(least(5, days)) from (
    select user_id, date_trunc('week', day) as w, count(distinct day) as days from s where p_board = 'consistency' group by user_id, w
  ) weeks group by user_id
  union all
  select user_id, least(300, sum(cardio_min)) from s where p_board = 'cardio-week' group by user_id having sum(cardio_min) > 0
$$;

create function private.board_allowed(p_board text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select l.all_boards or p_board = any (l.boards)
    from public.plan_limits l
    where l.plan = coalesce((select private.effective_plan(e) from public.entitlements e where e.user_id = (select auth.uid())), 'free')
  ), false)
$$;

create function private.check_board(p_board text, p_start date) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_board not in ('volume-week', 'consistency', 'cardio-week') then raise exception 'unknown_board'; end if;
  if p_start is null or (p_board = 'consistency' and extract(day from p_start) <> 1) or (p_board <> 'consistency' and extract(isodow from p_start) <> 1) then
    raise exception 'bad_period';
  end if;
  if not private.board_allowed(p_board) then raise exception 'board_locked'; end if;
end $$;

-- One page (50 rows) of a board. Ties share a rank.
create function private.board_page(p_board text, p_start date, p_page integer)
returns table (rank bigint, nickname text, avatar text, value numeric, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_board(p_board, p_start);
  return query
    select r.rank, p.nickname, p.avatar, r.value, r.user_id = (select auth.uid())
    from (select b.user_id, b.value, rank() over (order by b.value desc) as rank from private.board_scores(p_board, p_start) b) r
    join public.profiles p on p.id = r.user_id
    order by r.rank, lower(p.nickname)
    limit 50 offset greatest(0, least(coalesce(p_page, 1), 200) - 1) * 50;
end $$;

-- The caller's own place on a board, and how many people are on it.
create function private.board_me(p_board text, p_start date)
returns table (rank bigint, value numeric, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_board(p_board, p_start);
  return query
    with r as (select b.user_id, b.value, rank() over (order by b.value desc) as rank from private.board_scores(p_board, p_start) b)
    select (select r.rank from r where r.user_id = (select auth.uid())), (select r.value from r where r.user_id = (select auth.uid())), (select count(*) from r);
end $$;

create function public.leaderboard(p_board text, p_start date, p_page integer default 1)
returns table (rank bigint, nickname text, avatar text, value numeric, is_me boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.board_page(p_board, p_start, p_page)
$$;

create function public.leaderboard_me(p_board text, p_start date)
returns table (rank bigint, value numeric, total bigint)
language sql stable security invoker set search_path = '' as $$
  select * from private.board_me(p_board, p_start)
$$;

-- The public wrappers run as the caller, so the caller needs these three; the rest are only called by definers.
grant execute on function private.submit_summary(text, date, numeric, integer, integer, integer) to authenticated;
grant execute on function private.board_page(text, date, integer), private.board_me(text, date) to authenticated, anon;
grant usage on schema private to anon;
grant execute on function public.submit_session_summary(text, date, numeric, integer, integer, integer) to authenticated;
grant execute on function public.leaderboard(text, date, integer), public.leaderboard_me(text, date) to authenticated, anon;
