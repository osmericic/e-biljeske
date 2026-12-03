-- ============================================================
-- e-bilješke – prijelaz u novu školsku godinu (svake godine nakon 31. kolovoza)
--   * 4. razredi se brišu (zajedno s učenicima i dodjelama nastavnicima)
--   * 1., 2. i 3. razredi prelaze razred više: 1.E → 2.E, a školska godina 2026./2027. → 2027./2028.
--     Učenici i dodjele nastavnicima ostaju uz razred.
--   * nove 1. razrede administrator dodaje i uvozi iz e-Dnevnika
-- Provjera se pokreće svaki dan u 3:00 (UTC); radi samo kad je školska godina razreda završila.
-- ============================================================

create extension if not exists pg_cron;

drop function if exists public.zatvori_skolske_godine();

create or replace function public.prijelaz_skolske_godine()
returns text language plpgsql security definer set search_path = public as $$
declare
  obrisano integer;
  prebaceno integer;
begin
  -- razredi čija je školska godina završila (31. 8. godine u kojoj završava)
  create temp table if not exists _zavrsili (id uuid) on commit drop;
  delete from _zavrsili;
  insert into _zavrsili
  select r.id from public.razredi r
  where substring(r.skolska_godina from '^\d{4}\.?\s*/\s*(\d{4})') is not null
    and current_date > make_date(substring(r.skolska_godina from '^\d{4}\.?\s*/\s*(\d{4})')::int, 8, 31);

  -- završni (4.) razredi se brišu
  delete from public.razredi r
  using _zavrsili z
  where r.id = z.id and substring(r.naziv from '^\s*(\d)')::int >= 4;
  get diagnostics obrisano = row_count;

  -- ostali prelaze razred više i u sljedeću školsku godinu
  update public.razredi r
  set naziv = regexp_replace(r.naziv, '^\s*(\d)', (substring(r.naziv from '^\s*(\d)')::int + 1)::text),
      skolska_godina = substring(r.skolska_godina from '^\s*/?\s*\d{4}\.?\s*/\s*(\d{4})') || './' ||
                       (substring(r.skolska_godina from '^\d{4}\.?\s*/\s*(\d{4})')::int + 1)::text || '.'
  from _zavrsili z
  where r.id = z.id and substring(r.naziv from '^\s*(\d)') is not null;
  get diagnostics prebaceno = row_count;

  return 'obrisano: ' || obrisano || ', prebačeno: ' || prebaceno;
end $$;

revoke all on function public.prijelaz_skolske_godine() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname in ('zatvori-skolske-godine', 'prijelaz-skolske-godine');
select cron.schedule('prijelaz-skolske-godine', '0 3 * * *', 'select public.prijelaz_skolske_godine()');
