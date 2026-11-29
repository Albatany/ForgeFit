-- Sandbox payments: checkouts, provider events, subscriptions and an append-only audit log.
-- Every payment row is forced to sandbox = true. A live provider needs a new migration that a person reviews.

-- ---------------------------------------------------------------- audit log (append-only)

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_kind text not null check (actor_kind in ('system', 'user', 'admin', 'provider')),
  actor_id uuid,
  action text not null,
  target_user uuid,
  details jsonb not null default '{}'
);
create index audit_log_target_at on public.audit_log (target_user, at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select, insert on public.audit_log to service_role;

create function private.audit_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log is append-only';
end $$;
create trigger audit_log_no_change before update or delete on public.audit_log
  for each row execute function private.audit_append_only();

create function private.audit(p_kind text, p_actor uuid, p_action text, p_target uuid, p_details jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_kind, actor_id, action, target_user, details) values (p_kind, p_actor, p_action, p_target, coalesce(p_details, '{}'));
$$;

-- ---------------------------------------------------------------- payments, subscriptions, provider events

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  product_id text not null references public.products (id),
  provider text not null check (provider in ('mock-gateway', 'mock-store')),
  method text not null check (method in ('qris', 'card', 'store')),
  provider_ref text not null,
  amount integer not null check (amount > 0),
  currency text not null check (currency in ('IDR', 'USD')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'refunded')),
  sandbox boolean not null default true check (sandbox),
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create index payments_user_created on public.payments (user_id, created_at desc);
alter table public.payments enable row level security;
create trigger payments_touch before update on public.payments for each row execute function private.touch_updated_at();

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id),
  provider text not null,
  method text not null check (method in ('qris', 'card', 'store')),
  status text not null check (status in ('active', 'canceled', 'expired')),
  auto_renew boolean not null,
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  canceled_at timestamptz,
  sandbox boolean not null default true check (sandbox),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subscriptions_one_active on public.subscriptions (user_id) where status = 'active';
create index subscriptions_product on public.subscriptions (product_id);
alter table public.subscriptions enable row level security;
create trigger subscriptions_touch before update on public.subscriptions for each row execute function private.touch_updated_at();

create table public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null,
  result text,
  received_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
alter table public.payment_events enable row level security;

create index payments_product on public.payments (product_id);

revoke all on public.payments, public.subscriptions, public.payment_events from anon, authenticated;
grant select on public.payments, public.subscriptions to authenticated;
grant all on public.payments, public.subscriptions, public.payment_events to service_role;

create policy "payments: owner reads" on public.payments for select to authenticated using ((select auth.uid()) = user_id);
create policy "subscriptions: owner reads" on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);

-- Grace for manual (QRIS) renewals, mirrored from config/plans.json qrisGraceDays.
insert into public.app_settings (key, value, is_public) values ('payments.qris_grace_days', '3', true);

-- Shared HMAC secret between the sandbox provider and the webhook. Generated here, never written anywhere else.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'payment_webhook_secret',
  'HMAC-SHA256 secret for sandbox payment webhooks');

-- ---------------------------------------------------------------- server-only functions (service role)

create function public.ff_webhook_secret() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'payment_webhook_secret'
$$;

create function public.ff_create_checkout(p_user uuid, p_product text, p_currency text, p_method text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products;
  v_ent public.entitlements;
  v_current text;
  v_provider text := case p_method when 'store' then 'mock-store' when 'qris' then 'mock-gateway' when 'card' then 'mock-gateway' end;
  v_payment public.payments;
begin
  select * into v_product from public.products where id = p_product and active;
  if not found then raise exception 'unknown_product'; end if;
  if p_currency not in ('IDR', 'USD') then raise exception 'unknown_currency'; end if;
  if v_provider is null then raise exception 'unknown_method'; end if;
  select * into v_ent from public.entitlements where user_id = p_user;
  if not found then raise exception 'unknown_user'; end if;
  if v_ent.lifetime then raise exception 'already_lifetime'; end if;
  v_current := private.effective_plan(v_ent);
  if v_current = 'pro' and v_product.plan = 'plus' then raise exception 'cancel_first'; end if;
  if (select count(*) from public.payments where user_id = p_user and status = 'pending' and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_checkouts';
  end if;
  insert into public.payments (user_id, product_id, provider, method, provider_ref, amount, currency, expires_at)
  values (p_user, v_product.id, v_provider, p_method, 'sbx_' || replace(gen_random_uuid()::text, '-', ''),
          case p_currency when 'IDR' then v_product.price_idr else v_product.price_usd_cents end, p_currency,
          now() + case p_method when 'qris' then interval '15 minutes' else interval '30 minutes' end)
  returning * into v_payment;
  perform private.audit('user', p_user, 'checkout.created', p_user,
    jsonb_build_object('payment', v_payment.id, 'product', v_product.id, 'amount', v_payment.amount, 'currency', p_currency, 'method', p_method, 'sandbox', true));
  return jsonb_build_object('paymentId', v_payment.id, 'provider', v_provider, 'method', p_method, 'product', v_product.id,
    'plan', v_product.plan, 'interval', v_product.billing_interval, 'amount', v_payment.amount, 'currency', p_currency,
    'expiresAt', v_payment.expires_at, 'sandbox', true, 'upgrade', v_current <> 'free' and v_current <> v_product.plan);
end $$;

-- Applies one signed provider event exactly once. Returns what happened; never trusts the event's own claims
-- about the plan: everything is derived from the stored payment and product.
create function public.ff_apply_payment_event(p_provider text, p_event jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_event_id bigint;
  v_payment public.payments;
  v_product public.products;
  v_ent public.entitlements;
  v_type text := p_event ->> 'type';
  v_result text;
  v_start timestamptz;
  v_end timestamptz;
  v_grace interval := make_interval(days => coalesce((select (value #>> '{}')::int from public.app_settings where key = 'payments.qris_grace_days'), 3));
begin
  insert into public.payment_events (provider, provider_event_id, event_type, payload)
  values (p_provider, p_event ->> 'id', coalesce(v_type, 'unknown'), p_event)
  on conflict (provider, provider_event_id) do nothing
  returning id into v_event_id;
  if v_event_id is null then return 'duplicate'; end if;

  select * into v_payment from public.payments where provider = p_provider and provider_ref = p_event ->> 'provider_ref' for update;
  if not found then
    v_result := 'unknown_payment';
  elsif (p_event ->> 'amount')::int is distinct from v_payment.amount or p_event ->> 'currency' is distinct from v_payment.currency then
    v_result := 'amount_mismatch';
  elsif v_type = 'payment.paid' then
    if v_payment.status = 'paid' then v_result := 'already_paid';
    elsif v_payment.status <> 'pending' then v_result := 'not_pending';
    elsif v_payment.expires_at < now() then
      update public.payments set status = 'expired' where id = v_payment.id;
      v_result := 'payment_expired';
    elsif v_payment.user_id is null then v_result := 'user_deleted';
    else
      update public.payments set status = 'paid', paid_at = now() where id = v_payment.id;
      select * into v_product from public.products where id = v_payment.product_id;
      select * into v_ent from public.entitlements where user_id = v_payment.user_id for update;
      if v_product.billing_interval = 'lifetime' then
        update public.entitlements set plan = 'pro', lifetime = true, current_period_end = null, grace_until = null,
          source = case p_provider when 'mock-store' then 'sandbox-store' else 'sandbox-gateway' end
        where user_id = v_payment.user_id;
        update public.subscriptions set status = 'canceled', auto_renew = false, canceled_at = now()
        where user_id = v_payment.user_id and status = 'active';
      else
        -- Same plan: extend from the end of the paid period (renewing in grace does not give the grace days away).
        -- Another plan: the new period starts now.
        v_start := case when private.effective_plan(v_ent) = v_product.plan and v_ent.current_period_end is not null
                        then v_ent.current_period_end else now() end;
        v_end := v_start + case v_product.billing_interval when 'month' then interval '1 month' else interval '1 year' end;
        update public.entitlements set plan = v_product.plan, lifetime = false, current_period_end = v_end,
          grace_until = case v_payment.method when 'qris' then v_end + v_grace else null end,
          source = case p_provider when 'mock-store' then 'sandbox-store' else 'sandbox-gateway' end
        where user_id = v_payment.user_id;
        update public.subscriptions set product_id = v_product.id, provider = p_provider, method = v_payment.method,
          auto_renew = v_payment.method <> 'qris', current_period_start = v_start, current_period_end = v_end, canceled_at = null
        where user_id = v_payment.user_id and status = 'active';
        if not found then
          insert into public.subscriptions (user_id, product_id, provider, method, status, auto_renew, current_period_start, current_period_end)
          values (v_payment.user_id, v_product.id, p_provider, v_payment.method, 'active', v_payment.method <> 'qris', v_start, v_end);
        end if;
      end if;
      v_result := 'paid';
    end if;
  elsif v_type in ('payment.failed', 'payment.expired') then
    if v_payment.status = 'pending' then
      update public.payments set status = case v_type when 'payment.failed' then 'failed' else 'expired' end where id = v_payment.id;
      v_result := substr(v_type, 9);
    else v_result := 'not_pending'; end if;
  elsif v_type = 'payment.refunded' then
    if v_payment.status <> 'paid' then v_result := 'not_paid';
    else
      update public.payments set status = 'refunded' where id = v_payment.id;
      if v_payment.user_id is not null then
        update public.entitlements set plan = 'free', lifetime = false, current_period_end = null, grace_until = null, source = 'default'
        where user_id = v_payment.user_id;
        update public.subscriptions set status = 'canceled', auto_renew = false, canceled_at = now()
        where user_id = v_payment.user_id and status = 'active';
      end if;
      v_result := 'refunded';
    end if;
  else
    v_result := 'ignored';
  end if;

  update public.payment_events set result = v_result where id = v_event_id;
  perform private.audit('provider', null, 'payment.' || v_result, v_payment.user_id,
    jsonb_build_object('provider', p_provider, 'event', p_event ->> 'id', 'type', v_type, 'payment', v_payment.id, 'sandbox', true));
  return v_result;
end $$;

-- Stops auto-renewal. The plan stays until the end of the period already paid for.
create function public.ff_cancel_subscription(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sub public.subscriptions;
begin
  update public.subscriptions set auto_renew = false, canceled_at = now()
  where user_id = p_user and status = 'active' and auto_renew
  returning * into v_sub;
  if not found then raise exception 'nothing_to_cancel'; end if;
  perform private.audit('user', p_user, 'subscription.canceled', p_user, jsonb_build_object('subscription', v_sub.id, 'endsAt', v_sub.current_period_end));
  return jsonb_build_object('endsAt', v_sub.current_period_end);
end $$;

revoke execute on function public.ff_webhook_secret(), public.ff_create_checkout(uuid, text, text, text),
  public.ff_apply_payment_event(text, jsonb), public.ff_cancel_subscription(uuid) from public, anon, authenticated;
grant execute on function public.ff_webhook_secret(), public.ff_create_checkout(uuid, text, text, text),
  public.ff_apply_payment_event(text, jsonb), public.ff_cancel_subscription(uuid) to service_role;
revoke execute on function private.audit(text, uuid, text, uuid, jsonb), private.audit_append_only() from public;

-- ---------------------------------------------------------------- entitlement now says whether it renews

drop function public.my_entitlement();
create function public.my_entitlement()
returns table (plan text, effective_plan text, lifetime boolean, current_period_end timestamptz, grace_until timestamptz,
               source text, auto_renew boolean, method text)
language sql stable security invoker set search_path = '' as $$
  select e.plan, private.effective_plan(e), e.lifetime, e.current_period_end, e.grace_until, e.source,
         coalesce(s.auto_renew, false), s.method
  from public.entitlements e
  left join public.subscriptions s on s.user_id = e.user_id and s.status = 'active'
  where e.user_id = (select auth.uid())
$$;
grant execute on function public.my_entitlement() to authenticated;
