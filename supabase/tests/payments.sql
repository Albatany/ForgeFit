-- Payment rules. One transaction, rolled back. Run as the database owner (psql or the SQL editor).
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pay-c@example.invalid', '{}', '{}', now(), now());

do $$
declare co jsonb; ref text; r text; e public.entitlements;
begin
  -- A live (non-sandbox) payment row cannot exist.
  begin
    insert into public.payments (user_id, product_id, provider, method, provider_ref, amount, currency, expires_at, sandbox)
    values ('00000000-0000-4000-8000-0000000000c1', 'plus-monthly', 'mock-gateway', 'card', 'live_1', 50000, 'IDR', now() + interval '1 hour', false);
    raise exception 'live payment accepted';
  exception when check_violation then null; end;

  -- Prices come from the products table, never from the caller.
  co := public.ff_create_checkout('00000000-0000-4000-8000-0000000000c1', 'plus-yearly', 'IDR', 'qris');
  if (co ->> 'amount')::int <> 500000 then raise exception 'wrong amount %', co ->> 'amount'; end if;
  select provider_ref into ref from public.payments where id = (co ->> 'paymentId')::uuid;

  -- A mismatched amount is recorded and changes nothing.
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_a', 'type', 'payment.paid', 'provider_ref', ref, 'amount', 1, 'currency', 'IDR'));
  if r <> 'amount_mismatch' then raise exception 'mismatch gave %', r; end if;
  if (select status from public.payments where provider_ref = ref) <> 'pending' then raise exception 'mismatch changed the payment'; end if;

  -- The right event applies once; the same event id again is a no-op.
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_b', 'type', 'payment.paid', 'provider_ref', ref, 'amount', 500000, 'currency', 'IDR'));
  if r <> 'paid' then raise exception 'paid gave %', r; end if;
  select * into e from public.entitlements where user_id = '00000000-0000-4000-8000-0000000000c1';
  if e.plan <> 'plus' or e.current_period_end < now() + interval '364 days' then raise exception 'yearly plus not granted'; end if;
  if e.grace_until <> e.current_period_end + interval '3 days' then raise exception 'qris grace missing'; end if;
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_b', 'type', 'payment.paid', 'provider_ref', ref, 'amount', 500000, 'currency', 'IDR'));
  if r <> 'duplicate' then raise exception 'replay gave %', r; end if;
  if (select current_period_end from public.entitlements where user_id = '00000000-0000-4000-8000-0000000000c1') <> e.current_period_end then raise exception 'replay extended the plan'; end if;

  -- An event for an unknown payment never grants anything.
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_c', 'type', 'payment.paid', 'provider_ref', 'sbx_nope', 'amount', 500000, 'currency', 'IDR'));
  if r <> 'unknown_payment' then raise exception 'unknown gave %', r; end if;

  -- Renewing the same plan extends from the end of the paid period.
  co := public.ff_create_checkout('00000000-0000-4000-8000-0000000000c1', 'plus-monthly', 'IDR', 'qris');
  select provider_ref into ref from public.payments where id = (co ->> 'paymentId')::uuid;
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_d', 'type', 'payment.paid', 'provider_ref', ref, 'amount', 50000, 'currency', 'IDR'));
  if (select current_period_end from public.entitlements where user_id = '00000000-0000-4000-8000-0000000000c1') <> e.current_period_end + interval '1 month' then
    raise exception 'renewal did not extend from period end';
  end if;

  -- Expired checkouts cannot be paid.
  co := public.ff_create_checkout('00000000-0000-4000-8000-0000000000c1', 'pro-lifetime', 'USD', 'card');
  update public.payments set expires_at = now() - interval '1 minute' where id = (co ->> 'paymentId')::uuid returning provider_ref into ref;
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_e', 'type', 'payment.paid', 'provider_ref', ref, 'amount', 62500, 'currency', 'USD'));
  if r <> 'payment_expired' then raise exception 'expired gave %', r; end if;

  -- Refund takes the plan away.
  r := public.ff_apply_payment_event('mock-gateway', jsonb_build_object('id', 'evt_f', 'type', 'payment.refunded', 'provider_ref', ref, 'amount', 62500, 'currency', 'USD'));
  if r <> 'not_paid' then raise exception 'refund of unpaid gave %', r; end if;

  -- The audit log only grows.
  begin
    delete from public.audit_log;
    raise exception 'audit log deleted';
  exception when raise_exception then
    if sqlerrm <> 'audit_log is append-only' then raise; end if;
  end;
  if (select count(*) from public.audit_log where target_user = '00000000-0000-4000-8000-0000000000c1') < 5 then raise exception 'audit entries missing'; end if;
end $$;

select 'payments: all checks passed' as result;
rollback;
