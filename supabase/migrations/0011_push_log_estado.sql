-- Registro de avisos: guarda la respuesta del servicio de avisos (Apple, Google…) de cada envío,
-- para saber si se entregó, y cuenta los intentos para reintentar los que fallen.
alter table public.push_log
  add column if not exists estado int,
  add column if not exists motivo text,
  add column if not exists intentos int not null default 0;
