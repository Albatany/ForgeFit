-- Admin: who is an admin, login lockout, and the operations the admin panel may run.
-- Nothing here is reachable by anon or authenticated users. The `admin` Edge Function checks the caller
-- (signed in, TOTP-verified recently, listed in admin_users) and then calls these with the service role.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  note text
);
alter table public.admin_users enable row level security;

create table public.admin_login_attempts (
  id bigint generated always as identity primary key,
  email_hash text not null,
  ip_hash text not null,
  success boolean not null,
  at timestamptz not null default now()
);
create index admin_login_attempts_email on public.admin_login_attempts (email_hash, at desc);
create index admin_login_attempts_ip on public.admin_login_attempts (ip_hash, at desc);
alter table public.admin_login_attempts enable row level security;

revoke all on public.admin_users, public.admin_login_attempts from anon, authenticated;
grant all on public.admin_users, public.admin_login_attempts to service_role;

create function private.admin_audit(p_admin uuid, p_action text, p_target uuid, p_details jsonb) returns void
language sql security definer set search_path = '' as $$
  select private.audit('admin', p_admin, p_action, p_target, p_details)
$$;

-- ---------------------------------------------------------------- login lockout

create function public.ff_admin_is(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = p_user)
$$;

-- Locked after 5 failed attempts for one email, or 20 from one network, within 15 minutes.
create function public.ff_admin_login_gate(p_email_hash text, p_ip_hash text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with f as (
    select at, email_hash = p_email_hash as by_email, ip_hash = p_ip_hash as by_ip from public.admin_login_attempts
    where not success and at > now() - interval '15 minutes' and (email_hash = p_email_hash or ip_hash = p_ip_hash)
  )
  select case
    when (select count(*) from f where by_email) >= 5 or (select count(*) from f where by_ip) >= 20
    then jsonb_build_object('locked', true, 'retryAfter', greatest(1, ceil(extract(epoch from (select max(at) from f) + interval '15 minutes' - now())))::int)
    else jsonb_build_object('locked', false) end
$$;

create function public.ff_admin_login_record(p_email_hash text, p_ip_hash text, p_success boolean, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.admin_login_attempts (email_hash, ip_hash, success) values (p_email_hash, p_ip_hash, p_success);
  if p_success then perform private.admin_audit(p_user, 'admin.login', p_user, '{}'); end if;
  delete from public.admin_login_attempts where at < now() - interval '30 days';
end $$;

-- ---------------------------------------------------------------- read-only views for the panel

create function public.ff_admin_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'newUsers7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'plans', (select coalesce(jsonb_object_agg(p, n), '{}') from (select private.effective_plan(e) as p, count(*) as n from public.entitlements e group by 1) x),
    'optedIn', (select count(*) from public.profiles where leaderboard_opt_in),
    'held', (select count(*) from public.session_summaries where status = 'held'),
    'payments30d', (select jsonb_build_object('paid', count(*) filter (where status = 'paid'), 'failed', count(*) filter (where status = 'failed'), 'sandbox', bool_and(sandbox))
                    from public.payments where created_at > now() - interval '30 days'),
    'backupsBytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects where bucket_id = 'backups'))
$$;

create function public.ff_admin_users(p_query text, p_page integer)
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, nickname text, plan text, effective_plan text, lifetime boolean, current_period_end timestamptz, is_admin boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, p.nickname, e.plan, private.effective_plan(e), e.lifetime, e.current_period_end,
         exists (select 1 from public.admin_users a where a.user_id = u.id)
  from auth.users u left join public.profiles p on p.id = u.id left join public.entitlements e on e.user_id = u.id
  where coalesce(p_query, '') = '' or u.email ilike '%' || p_query || '%' or p.nickname ilike '%' || p_query || '%'
  order by u.created_at desc
  limit 50 offset greatest(0, coalesce(p_page, 1) - 1) * 50
$$;

create function public.ff_admin_held(p_page integer)
returns table (id uuid, nickname text, day date, strength_volume_kg numeric, strength_sets smallint, duration_min smallint, cardio_min smallint, hold_reason text, submitted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, p.nickname, s.day, s.strength_volume_kg, s.strength_sets, s.duration_min, s.cardio_min, s.hold_reason, s.submitted_at
  from public.session_summaries s left join public.profiles p on p.id = s.user_id
  where s.status = 'held' order by s.submitted_at
  limit 50 offset greatest(0, coalesce(p_page, 1) - 1) * 50
$$;

create function public.ff_admin_payments(p_page integer)
returns table (id uuid, email text, product_id text, method text, amount integer, currency text, status text, sandbox boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select pa.id, u.email::text, pa.product_id, pa.method, pa.amount, pa.currency, pa.status, pa.sandbox, pa.created_at
  from public.payments pa left join auth.users u on u.id = pa.user_id
  order by pa.created_at desc
  limit 50 offset greatest(0, coalesce(p_page, 1) - 1) * 50
$$;

create function public.ff_admin_audit(p_page integer)
returns table (at timestamptz, actor_kind text, actor_email text, action text, target_email text, details jsonb)
language sql stable security definer set search_path = '' as $$
  select a.at, a.actor_kind, au.email::text, a.action, tu.email::text, a.details
  from public.audit_log a left join auth.users au on au.id = a.actor_id left join auth.users tu on tu.id = a.target_user
  order by a.at desc
  limit 50 offset greatest(0, coalesce(p_page, 1) - 1) * 50
$$;

-- ---------------------------------------------------------------- actions (each one audited)

create function public.ff_admin_set_plan(p_admin uuid, p_user uuid, p_plan text, p_days integer, p_lifetime boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_plan not in ('free', 'plus', 'pro') then raise exception 'unknown_plan'; end if;
  if p_lifetime and p_plan <> 'pro' then raise exception 'lifetime_is_pro'; end if;
  if p_plan <> 'free' and not p_lifetime and coalesce(p_days, 0) not between 1 and 3660 then raise exception 'bad_days'; end if;
  if length(coalesce(trim(p_reason), '')) < 3 then raise exception 'reason_required'; end if;
  update public.entitlements set plan = p_plan, lifetime = coalesce(p_lifetime, false),
    current_period_end = case when p_plan = 'free' or p_lifetime then null else now() + make_interval(days => p_days) end,
    grace_until = null, source = case when p_plan = 'free' then 'default' else 'admin' end
  where user_id = p_user;
  if not found then raise exception 'unknown_user'; end if;
  perform private.admin_audit(p_admin, 'admin.set_plan', p_user, jsonb_build_object('plan', p_plan, 'days', p_days, 'lifetime', p_lifetime, 'reason', p_reason));
end $$;

create function public.ff_admin_review(p_admin uuid, p_summary uuid, p_decision text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if p_decision not in ('ok', 'removed') then raise exception 'bad_decision'; end if;
  update public.session_summaries set status = p_decision, hold_reason = case when p_decision = 'ok' then null else hold_reason end
  where id = p_summary and status = 'held' returning user_id into v_user;
  if not found then raise exception 'not_held'; end if;
  perform private.admin_audit(p_admin, 'admin.review_' || p_decision, v_user, jsonb_build_object('summary', p_summary));
end $$;

create function public.ff_admin_reset_nickname(p_admin uuid, p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set nickname = null, leaderboard_opt_in = false where id = p_user;
  if not found then raise exception 'unknown_user'; end if;
  perform private.admin_audit(p_admin, 'admin.reset_nickname', p_user, jsonb_build_object('reason', p_reason));
end $$;

create function public.ff_admin_blocklist(p_admin uuid, p_term text, p_add boolean) returns text[]
language plpgsql security definer set search_path = '' as $$
declare v_term text := lower(trim(coalesce(p_term, '')));
begin
  if v_term <> '' then
    if p_add then insert into private.nickname_blocklist (term) values (v_term) on conflict do nothing;
    else delete from private.nickname_blocklist where term = v_term; end if;
    perform private.admin_audit(p_admin, case when p_add then 'admin.block_term' else 'admin.unblock_term' end, null, jsonb_build_object('term', v_term));
  end if;
  return array(select term from private.nickname_blocklist order by term);
end $$;

-- Sandbox refund: goes through the same event path a provider refund would.
create function public.ff_admin_refund(p_admin uuid, p_payment uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_payment public.payments; v_result text;
begin
  select * into v_payment from public.payments where id = p_payment;
  if not found then raise exception 'unknown_payment'; end if;
  v_result := public.ff_apply_payment_event(v_payment.provider, jsonb_build_object('id', 'admin_refund_' || p_payment, 'type', 'payment.refunded',
    'provider_ref', v_payment.provider_ref, 'amount', v_payment.amount, 'currency', v_payment.currency, 'sandbox', true));
  perform private.admin_audit(p_admin, 'admin.refund', v_payment.user_id, jsonb_build_object('payment', p_payment, 'result', v_result));
  return v_result;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'ff_admin_is(uuid)', 'ff_admin_login_gate(text, text)', 'ff_admin_login_record(text, text, boolean, uuid)', 'ff_admin_overview()',
    'ff_admin_users(text, integer)', 'ff_admin_held(integer)', 'ff_admin_payments(integer)', 'ff_admin_audit(integer)',
    'ff_admin_set_plan(uuid, uuid, text, integer, boolean, text)', 'ff_admin_review(uuid, uuid, text)', 'ff_admin_reset_nickname(uuid, uuid, text)',
    'ff_admin_blocklist(uuid, text, boolean)', 'ff_admin_refund(uuid, uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
