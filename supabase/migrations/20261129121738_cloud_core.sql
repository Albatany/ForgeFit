-- ForgeFit cloud core.
-- The cloud holds only what the offline app cannot: identity, a public profile, the entitlement,
-- leaderboard summaries, payment logs and opt-in backups. Training data stays on the device.
-- Rules: RLS on every table, explicit grants, privileged helpers live in the unexposed `private` schema.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public;

-- ---------------------------------------------------------------- helpers

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- public profile

create table private.nickname_blocklist (
  term text primary key check (term = lower(term) and length(term) between 3 and 24)
);
alter table private.nickname_blocklist enable row level security;
-- Impersonation words. Admins extend the list from the admin panel.
insert into private.nickname_blocklist (term) values
  ('admin'), ('administrator'), ('moderator'), ('forgefit'), ('support'), ('official'), ('staff'), ('system'), ('root');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text,
  avatar text not null default 'dumbbell',
  leaderboard_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nickname_shape check (nickname is null or nickname ~ '^[A-Za-z0-9_.-]{3,24}$'),
  constraint avatar_shape check (avatar ~ '^[a-z0-9-]{1,24}$'),
  constraint opt_in_needs_nickname check (not leaderboard_opt_in or nickname is not null)
);
create unique index profiles_nickname_key on public.profiles (lower(nickname));
alter table public.profiles enable row level security;

create function private.check_nickname() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nickname is not null and exists (
    select 1 from private.nickname_blocklist b where position(b.term in lower(new.nickname)) > 0
  ) then
    raise exception 'nickname_not_allowed' using errcode = 'P0001', hint = 'Pick a different nickname.';
  end if;
  return new;
end $$;

create trigger profiles_nickname before insert or update of nickname on public.profiles
  for each row execute function private.check_nickname();
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nickname, avatar, leaderboard_opt_in) on public.profiles to authenticated;
grant all on public.profiles to service_role;

create policy "profiles: owner reads" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "profiles: owner updates" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------- plans, products, entitlement

-- Mirrors config/plans.json (tests/cloud-config.test.js keeps the two in step).
create table public.plan_limits (
  plan text primary key check (plan in ('free', 'plus', 'pro')),
  backup_versions smallint not null check (backup_versions >= 0),
  all_boards boolean not null,
  boards text[] not null default '{}'
);
alter table public.plan_limits enable row level security;
insert into public.plan_limits (plan, backup_versions, all_boards, boards) values
  ('free', 0, false, array['volume-week', 'consistency']),
  ('plus', 3, true, '{}'),
  ('pro', 10, true, '{}');

create table public.products (
  id text primary key,
  plan text not null check (plan in ('plus', 'pro')),
  billing_interval text not null check (billing_interval in ('month', 'year', 'lifetime')),
  price_idr integer not null check (price_idr > 0),
  price_usd_cents integer not null check (price_usd_cents > 0),
  active boolean not null default true,
  sort smallint not null default 0
);
alter table public.products enable row level security;
insert into public.products (id, plan, billing_interval, price_idr, price_usd_cents, sort) values
  ('plus-monthly', 'plus', 'month', 50000, 1500, 1),
  ('plus-yearly', 'plus', 'year', 500000, 15000, 2),
  ('pro-monthly', 'pro', 'month', 150000, 2500, 3),
  ('pro-yearly', 'pro', 'year', 1500000, 25000, 4),
  ('pro-lifetime', 'pro', 'lifetime', 3750000, 62500, 5);

-- One row per user, written only by the server (payment webhook, admin, sign-up trigger).
create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'plus', 'pro')),
  lifetime boolean not null default false,
  current_period_end timestamptz,
  grace_until timestamptz,
  source text not null default 'default' check (source in ('default', 'sandbox-gateway', 'sandbox-store', 'admin')),
  updated_at timestamptz not null default now(),
  constraint lifetime_is_pro check (not lifetime or plan = 'pro')
);
alter table public.entitlements enable row level security;
create trigger entitlements_touch before update on public.entitlements
  for each row execute function private.touch_updated_at();

-- The plan a user actually has right now: paid plans lapse to free after the period and any grace.
create function private.effective_plan(e public.entitlements) returns text
language sql stable set search_path = '' as $$
  select case
    when e.plan = 'free' then 'free'
    when e.lifetime then e.plan
    when greatest(e.current_period_end, e.grace_until) > now() then e.plan
    else 'free'
  end
$$;
grant execute on function private.effective_plan(public.entitlements) to authenticated, service_role;

revoke all on public.plan_limits, public.products, public.entitlements from anon, authenticated;
grant select on public.plan_limits, public.products to anon, authenticated;
grant select on public.entitlements to authenticated;
grant all on public.plan_limits, public.products, public.entitlements to service_role;

create policy "plan limits: public" on public.plan_limits for select to anon, authenticated using (true);
create policy "products: active are public" on public.products for select to anon, authenticated using (active);
create policy "entitlements: owner reads" on public.entitlements for select to authenticated
  using ((select auth.uid()) = user_id);

-- Read through RLS (security invoker): a user only ever sees their own row.
create function public.my_entitlement()
returns table (plan text, effective_plan text, lifetime boolean, current_period_end timestamptz, grace_until timestamptz, source text)
language sql stable security invoker set search_path = '' as $$
  select e.plan, private.effective_plan(e), e.lifetime, e.current_period_end, e.grace_until, e.source
  from public.entitlements e where e.user_id = (select auth.uid())
$$;
grant execute on function public.my_entitlement() to authenticated;

-- ---------------------------------------------------------------- settings and the entitlement signing key

create table public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_.]{1,64}$'),
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create trigger app_settings_touch before update on public.app_settings
  for each row execute function private.touch_updated_at();
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
create policy "app settings: public rows" on public.app_settings for select to anon, authenticated using (is_public);

-- The Ed25519 key pair is generated inside the entitlement Edge Function on first use. The private half
-- goes to Vault; the public half is a public setting. Only the service role can call these two.
create function public.ff_entitlement_key() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'private', (select decrypted_secret from vault.decrypted_secrets where name = 'entitlement_signing_key'),
    'public', (select value ->> 'key' from public.app_settings where key = 'entitlement_public_key'))
$$;

create function public.ff_store_entitlement_key(p_private text, p_public text) returns text
language plpgsql security definer set search_path = '' as $$
declare existing text;
begin
  perform pg_advisory_xact_lock(hashtext('ff_entitlement_key'));
  select value ->> 'key' into existing from public.app_settings where key = 'entitlement_public_key';
  if existing is not null then return existing; end if;
  perform vault.create_secret(p_private, 'entitlement_signing_key', 'Ed25519 private key (PKCS8, base64) for entitlement tokens');
  insert into public.app_settings (key, value, is_public)
    values ('entitlement_public_key', jsonb_build_object('key', p_public, 'alg', 'Ed25519'), true);
  return p_public;
end $$;

revoke execute on function public.ff_entitlement_key(), public.ff_store_entitlement_key(text, text) from public, anon, authenticated;
grant execute on function public.ff_entitlement_key(), public.ff_store_entitlement_key(text, text) to service_role;

-- ---------------------------------------------------------------- sign-up

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.entitlements (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------- cloud backups

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 26214400, array['application/json'])
on conflict (id) do nothing;

-- Free slots = versions the current plan allows minus files already stored. Free plan has none.
create function private.backup_slots_left() returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select l.backup_versions from public.entitlements e
    join public.plan_limits l on l.plan = private.effective_plan(e)
    where e.user_id = (select auth.uid())), 0)
  - (select count(*)::integer from storage.objects o
     where o.bucket_id = 'backups' and (storage.foldername(o.name))[1] = (select auth.uid())::text)
$$;
grant execute on function private.backup_slots_left() to authenticated;

create policy "backups: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "backups: owner uploads within plan" on storage.objects for insert to authenticated
  with check (bucket_id = 'backups' and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.backup_slots_left()) > 0);
create policy "backups: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = (select auth.uid())::text);
