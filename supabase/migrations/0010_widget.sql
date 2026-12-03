-- Widget de saldos para el iPhone (app Scriptable).
-- La app guarda aquí la última foto de saldos (nombre, últimos 4 dígitos, saldo y tipo de cada cuenta, y cuántas alertas hay
-- por revisar) y el hash SHA-256 de una clave personal de solo lectura. La función «widget» la lee con esa clave.
-- Sin llave foránea a auth.users: la app vacía la fila al anular el enlace, al borrar sus datos y antes de eliminar la cuenta,
-- y la función vacía la fila si el usuario ya no existe.
create table if not exists public.widget (
  user_id uuid primary key default auth.uid(),
  key_hash text unique check (key_hash is null or key_hash ~ '^[a-f0-9]{64}$'),
  datos jsonb check (datos is null or octet_length(datos::text) < 32768),
  actualizado timestamptz,
  creado timestamptz not null default now()
);
alter table public.widget enable row level security;
create policy widget_own_select on public.widget for select to authenticated using ((select auth.uid()) = user_id);
create policy widget_own_insert on public.widget for insert to authenticated with check ((select auth.uid()) = user_id);
create policy widget_own_update on public.widget for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.widget to authenticated;
