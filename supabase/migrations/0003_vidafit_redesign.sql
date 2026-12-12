-- Vidafit redesign: Socio fiscal/contact fields, mixed product+membership
-- invoicing, and (simulated, non-AFIP) receipt numbering.
--
-- IMPORTANT: the "invoice_number" / "cae" / "cae_expiry" fields on gm_orders
-- are NOT real AFIP electronic invoicing. There is no integration with AFIP's
-- web services or a third-party billing API here — the CAE is a locally
-- generated placeholder so the receipt UI can show the same shape as a real
-- "Factura C". Treat every receipt this app prints as an internal sales
-- record, not a document with fiscal validity, until a real invoicing
-- provider (e.g. an AFIP web service integration, or a provider like
-- tusfacturas.app / facturante) is wired in to replace this.

alter table gm_profiles
  add column if not exists dni text,
  add column if not exists birth_date date,
  add column if not exists address text,
  add column if not exists tax_condition text not null default 'consumidor_final'
    check (tax_condition in ('consumidor_final', 'monotributo', 'responsable_inscripto', 'exento')),
  add column if not exists medical_fitness_expiry date,
  add column if not exists health_coverage text,
  add column if not exists emergency_contact text,
  add column if not exists notes text;

-- Order items can now bill either a product line or a membership (cuota
-- mensual) charge, so a product is no longer mandatory on every line.
alter table gm_order_items
  alter column product_id drop not null,
  add column if not exists kind text not null default 'product' check (kind in ('product', 'membership')),
  add column if not exists membership_id uuid references gm_memberships (id) on delete set null,
  add column if not exists description text;

create sequence if not exists gm_invoice_seq start 480;

alter table gm_orders
  add column if not exists invoice_number int,
  add column if not exists invoice_type text not null default 'C',
  add column if not exists cae text,
  add column if not exists cae_expiry date;

-- Rewrite gm_create_order to accept a mix of product and membership lines.
-- Membership charges also renew the membership (push end_date out a month)
-- and are owner-only, since self-service clients never charge their own cuota.
create or replace function gm_create_order(
  p_items jsonb, -- [{"kind":"product","product_id":"...","quantity":2}, {"kind":"membership","membership_id":"...","amount":28000,"description":"..."}]
  p_client_id uuid,
  p_payment_method text,
  p_source text,
  p_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_total numeric(10, 2) := 0;
  v_item jsonb;
  v_kind text;
  v_product gm_products;
  v_membership gm_memberships;
  v_qty int;
  v_amount numeric(10, 2);
  v_description text;
  v_created_by uuid := gm_current_profile_id();
  v_invoice_number int;
  v_cae text;
  v_new_end date;
begin
  if v_created_by is null then
    raise exception 'not authenticated';
  end if;

  if p_client_id is not null and p_client_id <> v_created_by and not gm_is_current_owner() then
    raise exception 'not allowed';
  end if;

  if exists (select 1 from jsonb_array_elements(p_items) i where i ->> 'kind' = 'membership') and not gm_is_current_owner() then
    raise exception 'only the owner can charge membership fees';
  end if;

  v_invoice_number := nextval('gm_invoice_seq');
  -- Simulated CAE placeholder — see the file header note. Not a real AFIP authorization code.
  v_cae := lpad((floor(random() * 1e14))::bigint::text, 14, '0');

  insert into gm_orders (client_id, created_by, total, status, payment_method, source, notes, invoice_number, invoice_type, cae, cae_expiry)
  values (p_client_id, v_created_by, 0, 'paid', p_payment_method, p_source, p_notes, v_invoice_number, 'C', v_cae, current_date + 10)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_kind := coalesce(v_item ->> 'kind', 'product');

    if v_kind = 'product' then
      v_qty := (v_item ->> 'quantity')::int;
      if v_qty is null or v_qty <= 0 then
        raise exception 'invalid quantity';
      end if;

      select * into v_product from gm_products where id = (v_item ->> 'product_id')::uuid for update;
      if v_product.id is null then
        raise exception 'product not found';
      end if;
      if v_product.stock < v_qty then
        raise exception 'insufficient stock for %', v_product.name;
      end if;

      update gm_products set stock = stock - v_qty where id = v_product.id;

      insert into gm_order_items (order_id, kind, product_id, quantity, unit_price)
      values (v_order_id, 'product', v_product.id, v_qty, v_product.price);

      v_total := v_total + (v_product.price * v_qty);

    elsif v_kind = 'membership' then
      select * into v_membership from gm_memberships where id = (v_item ->> 'membership_id')::uuid for update;
      if v_membership.id is null then
        raise exception 'membership not found';
      end if;

      v_amount := (v_item ->> 'amount')::numeric;
      v_description := coalesce(v_item ->> 'description', 'Cuota mensual — ' || v_membership.plan_name);

      insert into gm_order_items (order_id, kind, membership_id, description, quantity, unit_price)
      values (v_order_id, 'membership', v_membership.id, v_description, 1, v_amount);

      v_new_end := (case when v_membership.end_date is null or v_membership.end_date < current_date then current_date else v_membership.end_date end);
      update gm_memberships
      set
        status = 'active',
        start_date = case when v_membership.end_date is null or v_membership.end_date < current_date then current_date else start_date end,
        end_date = (v_new_end + interval '1 month')::date
      where id = v_membership.id;

      v_total := v_total + v_amount;
    else
      raise exception 'invalid item kind';
    end if;
  end loop;

  update gm_orders set total = v_total where id = v_order_id;

  return v_order_id;
end;
$$;

grant execute on function gm_create_order(jsonb, uuid, text, text, text) to authenticated;
