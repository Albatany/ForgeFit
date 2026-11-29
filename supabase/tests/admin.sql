-- Admin rules. One transaction, rolled back. Run as the database owner.
-- A user whose own metadata claims "admin" must still be refused everywhere.
begin;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-x@example.invalid', '{"role":"admin"}', '{"role":"admin"}', now(), now());
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated","aal":"aal2","user_metadata":{"role":"admin"}}', true);
do $$
declare f text;
begin
  foreach f in array array['select public.ff_admin_overview()', 'select public.ff_admin_is(''00000000-0000-4000-8000-0000000000e1'')',
    'select * from public.ff_admin_users('''', 1)', 'select public.ff_admin_set_plan(''00000000-0000-4000-8000-0000000000e1'', ''00000000-0000-4000-8000-0000000000e1'', ''pro'', 30, false, ''self'')',
    'select public.ff_admin_login_gate(''a'', ''b'')', 'select * from public.admin_users', 'select * from public.audit_log', 'insert into public.admin_users (user_id) values (''00000000-0000-4000-8000-0000000000e1'')']
  loop
    begin
      execute f;
      raise exception 'allowed: %', f;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
reset role;
do $$ begin
  if public.ff_admin_is('00000000-0000-4000-8000-0000000000e1') then raise exception 'metadata made an admin'; end if;
  perform public.ff_admin_set_plan('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000e1', 'plus', 7, false, 'test grant');
  if (select count(*) from public.audit_log where action = 'admin.set_plan' and target_user = '00000000-0000-4000-8000-0000000000e1') <> 1 then raise exception 'set_plan not audited'; end if;
  for i in 1..5 loop perform public.ff_admin_login_record('h_email', 'h_ip', false, null); end loop;
  if not (public.ff_admin_login_gate('h_email', 'other_ip') ->> 'locked')::boolean then raise exception 'email lockout missing'; end if;
  if (public.ff_admin_login_gate('other_email', 'other_ip2') ->> 'locked')::boolean then raise exception 'lockout too broad'; end if;
end $$;
select 'admin: all checks passed' as result;
rollback;
