-- Aviso de movimientos: un solo aviso por movimiento final (transferencia, compra o depósito).
-- La función "avisos" marca aquí qué alertas de la bandeja ya se avisaron; la app las sigue leyendo y borrando como siempre.
alter table public.inbox add column if not exists avisado timestamptz;
create index if not exists inbox_sin_avisar on public.inbox (created_at) where avisado is null;
-- cada minuto, y solo si hay alertas de las últimas 6 horas sin avisar con al menos 30 s (deja llegar las demás del mismo momento)
select cron.schedule('avisos-1min','* * * * *',$$select net.http_post(url:='https://dxjyxmlknhjokkbatqla.supabase.co/functions/v1/avisos',headers:=jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from public.app_secrets where name='cron_key')),body:='{}'::jsonb,timeout_milliseconds:=55000) where exists (select 1 from public.inbox where avisado is null and created_at < now() - interval '30 seconds' and created_at > now() - interval '6 hours')$$);
