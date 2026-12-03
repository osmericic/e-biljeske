-- ============================================================
-- e-bilješke – automatsko zatvaranje školske godine
-- Razredi školske godine "2026./2027." (sa svim učenicima i dodjelama nastavnicima)
-- brišu se nakon 10. srpnja 2027. Provjera se pokreće svaki dan u 3:00 (UTC).
-- ============================================================

create extension if not exists pg_cron;

create or replace function public.zatvori_skolske_godine()
returns integer language plpgsql security definer set search_path = public as $$
declare
  obrisano integer;
begin
  delete from public.razredi r
  where substring(r.skolska_godina from '^\d{4}\.?\s*/\s*(\d{4})') is not null
    and current_date > make_date(substring(r.skolska_godina from '^\d{4}\.?\s*/\s*(\d{4})')::int, 7, 10);
  get diagnostics obrisano = row_count;
  return obrisano;
end $$;

revoke all on function public.zatvori_skolske_godine() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'zatvori-skolske-godine';
select cron.schedule('zatvori-skolske-godine', '0 3 * * *', 'select public.zatvori_skolske_godine()');
