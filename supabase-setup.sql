create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_name text not null check (char_length(patient_name) between 2 and 120),
  phone text not null check (char_length(phone) between 8 and 30),
  visit_date date not null,
  visit_time time not null,
  address text not null check (char_length(address) between 3 and 300),
  attendant text not null default 'Cliente',
  created_at timestamptz not null default now()
);

alter table public.appointments enable row level security;

revoke all on table public.appointments from anon, authenticated;
grant insert on table public.appointments to anon;
grant select, delete on table public.appointments to authenticated;

drop policy if exists "Clientes podem enviar agendamentos" on public.appointments;
create policy "Clientes podem enviar agendamentos"
on public.appointments for insert to anon
with check (true);

drop policy if exists "Cavi pode visualizar agendamentos" on public.appointments;
create policy "Cavi pode visualizar agendamentos"
on public.appointments for select to authenticated
using (true);

drop policy if exists "Cavi pode apagar agendamentos" on public.appointments;
create policy "Cavi pode apagar agendamentos"
on public.appointments for delete to authenticated
using (true);

do $$
begin
  alter publication supabase_realtime add table public.appointments;
exception
  when duplicate_object then null;
end $$;
