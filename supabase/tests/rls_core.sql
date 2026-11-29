-- RLS checks for the cloud core. Runs inside one transaction and rolls back, so it leaves no data behind.
-- Run with: psql "$DB_URL" -f supabase/tests/rls_core.sql   (or paste into the SQL editor)
-- Any failed check raises an exception and aborts; the last line prints 'rls_core: all checks passed'.
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@example.invalid', '{}', '{}', now(), now()),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@example.invalid', '{}', '{}', now(), now());

do $$ begin
  if (select count(*) from public.profiles where id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')) <> 2
  then raise exception 'sign-up trigger did not create profiles'; end if;
  if (select count(*) from public.entitlements where plan = 'free' and user_id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')) <> 2
  then raise exception 'sign-up trigger did not create free entitlements'; end if;
end $$;

-- ---------------------------------------------------------------- as user A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated","aal":"aal1"}', true);

do $$
declare n integer;
begin
  if (select count(*) from public.profiles) <> 1 then raise exception 'A can see other profiles'; end if;
  if (select count(*) from public.entitlements) <> 1 then raise exception 'A can see other entitlements'; end if;
  if (select effective_plan from public.my_entitlement()) <> 'free' then raise exception 'my_entitlement wrong'; end if;

  update public.profiles set avatar = 'trophy' where id = '00000000-0000-4000-8000-00000000000b';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A updated B''s profile'; end if;

  update public.profiles set nickname = 'lifter_a', avatar = 'trophy' where id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A could not update own profile'; end if;

  begin
    update public.profiles set id = '00000000-0000-4000-8000-00000000000c' where id = '00000000-0000-4000-8000-00000000000a';
    raise exception 'A changed own profile id';
  exception when insufficient_privilege then null; end;

  begin
    update public.profiles set nickname = 'ForgeFitAdmin' where id = '00000000-0000-4000-8000-00000000000a';
    raise exception 'blocked nickname accepted';
  exception when raise_exception then
    if sqlerrm <> 'nickname_not_allowed' then raise; end if;
  end;

  begin
    update public.entitlements set plan = 'pro', lifetime = true;
    raise exception 'A raised own plan';
  exception when insufficient_privilege then null; end;

  begin
    insert into public.entitlements (user_id, plan) values ('00000000-0000-4000-8000-00000000000a', 'pro');
    raise exception 'A inserted an entitlement';
  exception when insufficient_privilege then null; end;

  begin
    perform public.ff_entitlement_key();
    raise exception 'A can read the signing key';
  exception when insufficient_privilege then null; end;

  begin
    perform public.ff_store_entitlement_key('x', 'y');
    raise exception 'A can store a signing key';
  exception when insufficient_privilege then null; end;

  if (select count(*) from public.app_settings where not is_public) <> 0 then raise exception 'private settings leak'; end if;
  if (select count(*) from public.products) <> 5 then raise exception 'products not readable'; end if;

  -- Free plan: no backup slots.
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000a/free.json', '00000000-0000-4000-8000-00000000000a');
    raise exception 'free plan uploaded a backup';
  exception when insufficient_privilege then null; end;
end $$;

-- Grant A the Plus plan as the server would.
reset role;
update public.entitlements set plan = 'plus', current_period_end = now() + interval '30 days', source = 'admin'
  where user_id = '00000000-0000-4000-8000-00000000000a';
insert into storage.objects (bucket_id, name, owner_id)
  values ('backups', '00000000-0000-4000-8000-00000000000b/b.json', '00000000-0000-4000-8000-00000000000b');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated","aal":"aal1"}', true);

do $$
declare n integer;
begin
  if (select effective_plan from public.my_entitlement()) <> 'plus' then raise exception 'plus not effective'; end if;
  insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000a/1.json', '00000000-0000-4000-8000-00000000000a');
  insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000a/2.json', '00000000-0000-4000-8000-00000000000a');
  insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000a/3.json', '00000000-0000-4000-8000-00000000000a');
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000a/4.json', '00000000-0000-4000-8000-00000000000a');
    raise exception 'plus stored a 4th backup version';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-4000-8000-00000000000b/x.json', '00000000-0000-4000-8000-00000000000a');
    raise exception 'A wrote into B''s backup folder';
  exception when insufficient_privilege then null; end;
  if (select count(*) from storage.objects where bucket_id = 'backups') <> 3 then raise exception 'A sees backups that are not A''s'; end if;
  -- Rows only exist inside this transaction, so the storage delete guard can be lifted to test the policy.
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'backups' and name like '00000000-0000-4000-8000-00000000000b/%';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A deleted B''s backup'; end if;
  delete from storage.objects where bucket_id = 'backups' and name = '00000000-0000-4000-8000-00000000000a/1.json';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A could not delete own backup'; end if;
end $$;

-- ---------------------------------------------------------------- lapsed plan falls back to free
reset role;
update public.entitlements set current_period_end = now() - interval '1 day', grace_until = null
  where user_id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
do $$ begin
  if (select effective_plan from public.my_entitlement()) <> 'free' then raise exception 'lapsed plan still paid'; end if;
end $$;

-- ---------------------------------------------------------------- as anon
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  begin
    perform 1 from public.profiles;
    raise exception 'anon can read profiles';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.entitlements;
    raise exception 'anon can read entitlements';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.products) <> 5 then raise exception 'anon cannot read products'; end if;
  if (select count(*) from storage.objects where bucket_id = 'backups') <> 0 then raise exception 'anon sees backups'; end if;
end $$;

reset role;
select 'rls_core: all checks passed' as result;
rollback;
