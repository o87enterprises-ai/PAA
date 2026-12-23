-- Admin role and bookkeeping. Money is stored in whole cents.

alter table public.profiles add column role text not null default 'customer' check (role in ('customer','admin'));
-- init.sql already limits signed-in users to updating full_name, so nobody can promote themselves.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create policy "Admins can view all profiles" on public.profiles for select using (public.is_admin());

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null,
  vendor text not null,
  amount_cents integer not null check (amount_cents <> 0), -- negative = refund to us
  category text not null default 'Other',
  payment_method text,
  notes text,
  receipt_path text, -- path in the private "receipts" bucket
  created_at timestamptz not null default now()
);
create index on public.expenses (spent_on);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity (start with 1001),
  client_name text not null,
  client_email text,
  issued_on date not null,
  due_on date,
  paid_on date,
  status text not null default 'draft' check (status in ('draft','sent','paid','void')),
  items jsonb not null default '[]', -- [{description, quantity, unit_cents}]
  total_cents integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table public.income (
  id uuid primary key default gen_random_uuid(),
  received_on date not null,
  kind text not null default 'revenue' check (kind in ('revenue','donation')),
  source text not null default 'Other',
  payer text,
  amount_cents integer not null check (amount_cents <> 0), -- negative = refund
  notes text,
  stripe_ref text unique, -- makes webhook retries harmless
  invoice_id uuid unique references public.invoices on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.income (received_on);

-- The database computes invoice totals and keeps revenue in step with "paid".
create or replace function public.invoice_totals()
returns trigger language plpgsql as $$
begin
  select coalesce(sum(round((i->>'quantity')::numeric * (i->>'unit_cents')::numeric)), 0)
    into new.total_cents from jsonb_array_elements(new.items) i;
  if new.status = 'paid' then
    new.paid_on := coalesce(new.paid_on, current_date);
  else
    new.paid_on := null;
  end if;
  return new;
end $$;
create trigger invoice_totals before insert or update on public.invoices
  for each row execute function public.invoice_totals();

create or replace function public.invoice_income()
returns trigger language plpgsql as $$
begin
  if new.status = 'paid' and new.total_cents <> 0 then
    insert into public.income (received_on, kind, source, payer, amount_cents, invoice_id)
    values (new.paid_on, 'revenue', 'Invoice', new.client_name, new.total_cents, new.id)
    on conflict (invoice_id) do update
      set received_on = excluded.received_on, payer = excluded.payer, amount_cents = excluded.amount_cents;
  else
    delete from public.income where invoice_id = new.id;
  end if;
  return new;
end $$;
create trigger invoice_income after insert or update on public.invoices
  for each row execute function public.invoice_income();

-- Totals per month / type / category. Runs as the caller, so row security applies.
create or replace function public.books_summary(from_date date, to_date date)
returns table (month text, kind text, category text, total_cents bigint)
language sql stable security invoker set search_path = public as $$
  select to_char(spent_on, 'YYYY-MM'), 'expense', e.category, sum(e.amount_cents)
    from public.expenses e where spent_on between from_date and to_date group by 1, 3
  union all
  select to_char(received_on, 'YYYY-MM'), i.kind, i.source, sum(i.amount_cents)
    from public.income i where received_on between from_date and to_date group by 1, 2, 3
$$;

alter table public.expenses enable row level security;
alter table public.invoices enable row level security;
alter table public.income enable row level security;
create policy "Admins manage expenses" on public.expenses for all using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage invoices" on public.invoices for all using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage income" on public.income for all using (public.is_admin()) with check (public.is_admin());

-- Private storage for receipt images
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false), ('products', 'products', false)
  on conflict (id) do nothing;
create policy "Admins manage receipts" on storage.objects for all
  using (bucket_id = 'receipts' and public.is_admin())
  with check (bucket_id = 'receipts' and public.is_admin());
