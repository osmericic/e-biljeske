-- ============================================================
-- e-bilješke – više škola, školske licence i pozivni kodovi
-- Pokreni jednom u Supabase: SQL Editor → New query → Run
-- (nakon razredi.sql; postojeći razredi i nastavnici prelaze
--  u Tehničku školu Slavonski Brod)
--
-- Uloge:
--   glavni admin   profiles.is_superadmin  – vidi i uređuje sve škole
--   admin škole    profiles.is_admin       – uređuje samo svoju školu
--   nastavnik      –                       – vidi samo dodijeljene razrede
-- Nastavnici se sami registriraju e-mailom, lozinkom i pozivnim
-- kodom škole; kad licenca škole istekne, nitko iz te škole
-- (osim glavnog admina) ne vidi podatke.
-- ============================================================

create table if not exists public.skole (
  id          uuid primary key default gen_random_uuid(),
  naziv       text not null,
  mjesto      text,
  kod         text not null unique,
  licenca_do  date,                          -- null = bez isteka
  aktivna     boolean not null default true,
  napomena    text,
  created_at  timestamptz not null default now()
);

alter table public.profiles add column if not exists skola_id uuid references public.skole(id) on delete set null;
alter table public.profiles add column if not exists is_superadmin boolean not null default false;
alter table public.razredi  add column if not exists skola_id uuid references public.skole(id) on delete cascade;
create index if not exists profiles_skola_idx on public.profiles(skola_id);
create index if not exists razredi_skola_idx  on public.razredi(skola_id);

-- ---------- Pozivni kod: inicijali škole + 4 znaka, npr. TSSB-7K4Q ----------
create or replace function public.novi_kod(p_naziv text)
returns text language plpgsql volatile set search_path = public as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  pref text; k text; i int;
begin
  select string_agg(left(w, 1), '') into pref
  from regexp_split_to_table(upper(translate(coalesce(p_naziv, ''), 'čćžšđČĆŽŠĐ', 'cczsdCCZSD')), '[^A-Z0-9]+') as w
  where w <> '';
  pref := left(coalesce(nullif(pref, ''), 'SK'), 4);
  loop
    k := pref || '-';
    for i in 1..4 loop
      k := k || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    end loop;
    exit when not exists (select 1 from public.skole where kod = k);
  end loop;
  return k;
end $$;

create or replace function public.skole_kod_auto()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.kod is null or trim(new.kod) = '' then new.kod := public.novi_kod(new.naziv); end if;
  new.kod := upper(trim(new.kod));
  return new;
end $$;
drop trigger if exists skole_kod on public.skole;
create trigger skole_kod before insert or update of kod on public.skole
  for each row execute function public.skole_kod_auto();

-- ---------- Postojeći podaci → Tehnička škola Slavonski Brod ----------
do $$
declare s uuid;
begin
  select id into s from public.skole where naziv = 'Tehnička škola Slavonski Brod' limit 1;
  if s is null then
    insert into public.skole (naziv, mjesto, licenca_do, napomena)
    values ('Tehnička škola Slavonski Brod', 'Slavonski Brod', null, 'Matična škola – bez naplate')
    returning id into s;
  end if;
  update public.razredi  set skola_id = s where skola_id is null;
  update public.profiles set skola_id = s where skola_id is null;
end $$;
update public.profiles set is_superadmin = true, is_admin = true where email = 'slaven.osmericic@gmail.com';
alter table public.razredi alter column skola_id set not null;

-- ---------- Pomoćne funkcije ----------
create or replace function public.je_super()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_superadmin and aktivan);
$$;

create or replace function public.moja_skola()
returns uuid language sql stable security definer set search_path = public as $$
  select skola_id from public.profiles where id = auth.uid();
$$;

create or replace function public.licenca_ok(s uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.skole
                 where id = s and aktivna and (licenca_do is null or licenca_do >= current_date));
$$;

create or replace function public.je_admin_skole(s uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.je_super() or exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin and aktivan and skola_id = s and public.licenca_ok(s));
$$;

-- stara funkcija ostaje za kompatibilnost: admin bilo koje škole
create or replace function public.je_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.je_super() or exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin and aktivan and public.licenca_ok(skola_id));
$$;

create or replace function public.razred_skola(r uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select skola_id from public.razredi where id = r;
$$;

create or replace function public.ima_razred(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.nastavnik_razred nr
    join public.profiles p on p.id = nr.nastavnik_id
    join public.razredi z on z.id = nr.razred_id
    where nr.razred_id = r and nr.nastavnik_id = auth.uid() and p.aktivan
      and p.skola_id = z.skola_id and public.licenca_ok(z.skola_id));
$$;

-- novi razred bez navedene škole ide u školu onoga tko ga dodaje
create or replace function public.razredi_skola_auto()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.skola_id is null then new.skola_id := public.moja_skola(); end if;
  return new;
end $$;
drop trigger if exists razredi_skola on public.razredi;
create trigger razredi_skola before insert on public.razredi
  for each row execute function public.razredi_skola_auto();

-- samo glavni admin mijenja školu i ulogu glavnog admina
-- (izmjene iz SQL Editora, bez prijavljenog korisnika, su dopuštene)
create or replace function public.profiles_zastita()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.je_super() then
    new.is_superadmin := old.is_superadmin;
    if old.is_superadmin then new.aktivan := old.aktivan; new.is_admin := old.is_admin; end if;
    if old.skola_id is not null then new.skola_id := old.skola_id; end if;
    if new.skola_id is distinct from old.skola_id and new.skola_id is distinct from public.moja_skola() then
      new.skola_id := old.skola_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_zastita on public.profiles;
create trigger profiles_zastita before update on public.profiles
  for each row execute function public.profiles_zastita();

-- ---------- Registracija s pozivnim kodom ----------
create or replace function public.novi_korisnik()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kod   text := nullif(upper(trim(new.raw_user_meta_data->>'kod')), '');
  v_ime   text := nullif(trim(new.raw_user_meta_data->>'ime'), '');
  v_skola uuid;
begin
  if v_kod is not null then
    select id into v_skola from public.skole
    where kod = v_kod and aktivna and (licenca_do is null or licenca_do >= current_date);
    if v_skola is null then
      raise exception 'Pozivni kod škole nije ispravan ili je licenca istekla.';
    end if;
  end if;
  insert into public.profiles (id, email, ime, skola_id) values (new.id, new.email, v_ime, v_skola)
  on conflict (id) do nothing;
  return new;
end $$;

-- provjera koda prije registracije (dostupno i bez prijave)
create or replace function public.provjeri_kod(p_kod text)
returns text language sql stable security definer set search_path = public as $$
  select naziv from public.skole
  where kod = upper(trim(p_kod)) and aktivna and (licenca_do is null or licenca_do >= current_date);
$$;

-- stanje prijavljenog korisnika: uloga, škola i licenca
create or replace function public.moj_status()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'super',      p.is_superadmin and p.aktivan,
    'admin',      p.is_admin and p.aktivan,
    'aktivan',    p.aktivan,
    'skola_id',   s.id,
    'skola',      s.naziv,
    'kod',        case when p.is_admin or p.is_superadmin then s.kod end,
    'licenca_do', s.licenca_do,
    'licenca_ok', coalesce(s.aktivna and (s.licenca_do is null or s.licenca_do >= current_date), false))
  from public.profiles p left join public.skole s on s.id = p.skola_id
  where p.id = auth.uid();
$$;

-- pregled svih škola s brojkama (samo glavni admin)
create or replace function public.skole_pregled()
returns table (id uuid, naziv text, mjesto text, kod text, licenca_do date, aktivna boolean,
               napomena text, nastavnika bigint, razreda bigint, ucenika bigint)
language sql stable security definer set search_path = public as $$
  select s.id, s.naziv, s.mjesto, s.kod, s.licenca_do, s.aktivna, s.napomena,
         (select count(*) from public.profiles p where p.skola_id = s.id),
         (select count(*) from public.razredi r where r.skola_id = s.id),
         (select count(*) from public.ucenici u join public.razredi r on r.id = u.razred_id where r.skola_id = s.id)
  from public.skole s
  where public.je_super()
  order by s.naziv;
$$;

create or replace function public.skola_novi_kod(s uuid)
returns text language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not public.je_super() then raise exception 'Samo glavni administrator.'; end if;
  update public.skole set kod = public.novi_kod(naziv) where id = s returning kod into k;
  return k;
end $$;

-- ---------- Row Level Security ----------
alter table public.skole enable row level security;
revoke all on public.skole from anon;
grant select, insert, update, delete on public.skole to authenticated;
revoke all on function public.provjeri_kod(text) from public;
grant execute on function public.provjeri_kod(text) to anon, authenticated;
grant execute on function public.moj_status(), public.skole_pregled(), public.skola_novi_kod(uuid) to authenticated;

drop policy if exists skole_select on public.skole;
drop policy if exists skole_super  on public.skole;
create policy skole_select on public.skole for select to authenticated
  using (public.je_super() or id = public.moja_skola());
create policy skole_super on public.skole for all to authenticated
  using (public.je_super()) with check (public.je_super());

drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_admin  on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.je_super() or (skola_id is not null and public.je_admin_skole(skola_id)));
create policy profiles_admin on public.profiles for update to authenticated
  using (public.je_super() or (skola_id is not null and public.je_admin_skole(skola_id)))
  with check (public.je_super() or (skola_id is not null and public.je_admin_skole(skola_id)));

drop policy if exists razredi_select on public.razredi;
drop policy if exists razredi_admin  on public.razredi;
create policy razredi_select on public.razredi for select to authenticated
  using (public.je_admin_skole(skola_id) or public.ima_razred(id));
create policy razredi_admin on public.razredi for all to authenticated
  using (public.je_admin_skole(skola_id)) with check (public.je_admin_skole(skola_id));

drop policy if exists ucenici_select on public.ucenici;
drop policy if exists ucenici_admin  on public.ucenici;
create policy ucenici_select on public.ucenici for select to authenticated
  using (public.je_admin_skole(public.razred_skola(razred_id)) or public.ima_razred(razred_id));
create policy ucenici_admin on public.ucenici for all to authenticated
  using (public.je_admin_skole(public.razred_skola(razred_id)))
  with check (public.je_admin_skole(public.razred_skola(razred_id)));

drop policy if exists nr_select on public.nastavnik_razred;
drop policy if exists nr_admin  on public.nastavnik_razred;
create policy nr_select on public.nastavnik_razred for select to authenticated
  using (nastavnik_id = auth.uid() or public.je_admin_skole(public.razred_skola(razred_id)));
create policy nr_admin on public.nastavnik_razred for all to authenticated
  using (public.je_admin_skole(public.razred_skola(razred_id)))
  with check (public.je_admin_skole(public.razred_skola(razred_id))
              and exists (select 1 from public.profiles p
                          where p.id = nastavnik_id and p.skola_id = public.razred_skola(razred_id)));
