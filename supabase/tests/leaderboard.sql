-- Leaderboard rules. One transaction, rolled back. Run as the database owner.
begin;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lb-a@example.invalid', '{}', '{}', now(), now()),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lb-b@example.invalid', '{}', '{}', now(), now()),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lb-c@example.invalid', '{}', '{}', now(), now());
update public.profiles set nickname = 'lb_alpha', leaderboard_opt_in = true where id = '00000000-0000-4000-8000-0000000000d1';
update public.profiles set nickname = 'lb_bravo', leaderboard_opt_in = true where id = '00000000-0000-4000-8000-0000000000d2';
create temp table week as select date_trunc('week', now() at time zone 'utc')::date as monday;
grant select on week to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
do $$
declare m date := (select monday from week); r text;
begin
  if public.submit_session_summary('a1', m, 5000, 20, 60, 0) <> 'ok' then raise exception 'normal session not ok'; end if;
  if public.submit_session_summary('a2', m, 45000, 60, 120, 0) <> 'held' then raise exception 'huge session not held'; end if;
  if public.submit_session_summary('a3', m, 0, 0, 200, 200) <> 'ok' then raise exception 'cardio session not ok'; end if;
  if public.submit_session_summary('a4', m + 1, 0, 0, 200, 200) <> 'ok' then raise exception 'second cardio not ok'; end if;
  if public.submit_session_summary('a1', m, 6000, 20, 60, 0) <> 'ok' then raise exception 'resubmit not ok'; end if;
  begin
    perform public.submit_session_summary('a5', m, 150000, 10, 60, 0);
    raise exception 'impossible volume accepted';
  exception when raise_exception then if sqlerrm <> 'implausible' then raise; end if; end;
  begin
    perform public.submit_session_summary('a6', m - 60, 100, 1, 10, 0);
    raise exception 'old session accepted';
  exception when raise_exception then if sqlerrm <> 'out_of_window' then raise; end if; end;
  -- Free plan sees free boards only.
  begin
    perform * from public.leaderboard('cardio-week', m);
    raise exception 'free user saw a paid board';
  exception when raise_exception then if sqlerrm <> 'board_locked' then raise; end if; end;
  begin
    perform * from public.leaderboard('volume-week', m + 1);
    raise exception 'non-Monday period accepted';
  exception when raise_exception then if sqlerrm <> 'bad_period' then raise; end if; end;
  -- Others' raw summaries stay private.
  if (select count(*) from public.session_summaries where user_id <> '00000000-0000-4000-8000-0000000000d1') <> 0 then raise exception 'summaries leak'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
do $$ begin
  if public.submit_session_summary('b1', (select monday from week), 8000, 24, 70, 0) <> 'ok' then raise exception 'b not ok'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d3","role":"authenticated"}', true);
do $$ begin
  perform public.submit_session_summary('c1', (select monday from week), 1000, 5, 30, 0);
  raise exception 'not opted in but accepted';
exception when raise_exception then if sqlerrm <> 'not_opted_in' then raise; end if; end $$;

reset role;
update public.entitlements set plan = 'plus', current_period_end = now() + interval '1 month' where user_id = '00000000-0000-4000-8000-0000000000d1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
do $$
declare m date := (select monday from week); top record; me record;
begin
  select * into top from public.leaderboard('volume-week', m) limit 1;
  if top.nickname <> 'lb_bravo' or top.value <> 8000 then raise exception 'volume board wrong: % %', top.nickname, top.value; end if;
  select * into me from public.leaderboard_me('volume-week', m);
  if me.rank <> 2 or me.value <> 6000 or me.total <> 2 then raise exception 'my rank wrong: % % %', me.rank, me.value, me.total; end if;
  -- 400 cardio minutes are credited as 300.
  if (select value from public.leaderboard('cardio-week', m) where is_me) <> 300 then raise exception 'cardio cap missing'; end if;
end $$;

-- Opting out removes the user from every board at once.
reset role;
update public.profiles set leaderboard_opt_in = false where id = '00000000-0000-4000-8000-0000000000d2';
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  if (select count(*) from public.leaderboard('volume-week', (select monday from week))) <> 1 then raise exception 'opted-out user still listed'; end if;
end $$;

reset role;
select 'leaderboard: all checks passed' as result;
rollback;
