-- ============================================================
-- e-bilješke – razredi, učenici i nastavnici (Supabase)
-- Pokreni jednom u Supabase: SQL Editor → New query → Run
-- ============================================================

-- Profili nastavnika (1:1 s auth.users, puni se automatski)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  ime         text,
  is_admin    boolean not null default false,
  aktivan     boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.razredi (
  id              uuid primary key default gen_random_uuid(),
  naziv           text not null,                    -- npr. 2.E
  zanimanje_id    text,                             -- id iz data/kurikuli/index.json
  skolska_godina  text not null default '2026./2027.',
  created_at      timestamptz not null default now()
);

create table if not exists public.ucenici (
  id          uuid primary key default gen_random_uuid(),
  razred_id   uuid not null references public.razredi(id) on delete cascade,
  prezime     text not null,
  ime         text not null,
  spol        char(1) not null default 'M' check (spol in ('M','Z')),
  redni_broj  int,
  created_at  timestamptz not null default now()
);
create index if not exists ucenici_razred_idx on public.ucenici(razred_id);

create table if not exists public.nastavnik_razred (
  nastavnik_id  uuid not null references public.profiles(id) on delete cascade,
  razred_id     uuid not null references public.razredi(id) on delete cascade,
  primary key (nastavnik_id, razred_id)
);

-- ---------- Pomoćne funkcije ----------
create or replace function public.je_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and is_admin and aktivan);
$$;

create or replace function public.ima_razred(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nastavnik_razred nr
                 join public.profiles p on p.id = nr.nastavnik_id
                 where nr.razred_id = r and nr.nastavnik_id = auth.uid() and p.aktivan);
$$;

-- Novi korisnik (Authentication → Add user) automatski dobiva profil
create or replace function public.novi_korisnik()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.novi_korisnik();

-- Profili za korisnike koji već postoje
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- ---------- Row Level Security ----------
alter table public.profiles          enable row level security;
alter table public.razredi           enable row level security;
alter table public.ucenici           enable row level security;
alter table public.nastavnik_razred  enable row level security;

-- Anonimni korisnici (bez prijave) ne vide ništa
revoke all on public.profiles, public.razredi, public.ucenici, public.nastavnik_razred from anon;
grant select, insert, update, delete on public.profiles, public.razredi, public.ucenici, public.nastavnik_razred to authenticated;

drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_admin  on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.je_admin());
create policy profiles_admin on public.profiles for update to authenticated
  using (public.je_admin()) with check (public.je_admin());

drop policy if exists razredi_select on public.razredi;
drop policy if exists razredi_admin  on public.razredi;
create policy razredi_select on public.razredi for select to authenticated
  using (public.je_admin() or public.ima_razred(id));
create policy razredi_admin on public.razredi for all to authenticated
  using (public.je_admin()) with check (public.je_admin());

drop policy if exists ucenici_select on public.ucenici;
drop policy if exists ucenici_admin  on public.ucenici;
create policy ucenici_select on public.ucenici for select to authenticated
  using (public.je_admin() or public.ima_razred(razred_id));
create policy ucenici_admin on public.ucenici for all to authenticated
  using (public.je_admin()) with check (public.je_admin());

drop policy if exists nr_select on public.nastavnik_razred;
drop policy if exists nr_admin  on public.nastavnik_razred;
create policy nr_select on public.nastavnik_razred for select to authenticated
  using (nastavnik_id = auth.uid() or public.je_admin());
create policy nr_admin on public.nastavnik_razred for all to authenticated
  using (public.je_admin()) with check (public.je_admin());

-- ============================================================
-- NAKON POKRETANJA: sebe postavi za administratora
-- (prvo napravi svoj korisnički račun u Authentication → Users → Add user)
--
-- update public.profiles set is_admin = true, ime = 'Slaven Osmeričić'
-- where email = 'slaven.osmericic@gmail.com';
-- ============================================================
